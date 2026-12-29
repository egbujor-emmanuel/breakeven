/** From a scored round to a locked weight vote and a public record. The key stays here; strangers' lists are played next door (sandbox.ts). */
import { createHash } from 'node:crypto'
import type { List } from '../../engine/src/list.ts'
import { closes, closeTime } from './clock.ts'
import { digest, type Collection } from './collection.ts'
import { related } from './related.ts'
import { opensAt } from './epoch.ts'
import type { Gathered } from './gather.ts'
import { lock, roundAt } from './lock.ts'
import { whole, type Net } from './net.ts'
import { hiddenIn, type Answer, type Job } from './referee.ts'
import { isOpening, type Fixed } from './reports.ts'
import { toWeights } from './weights.ts'

const sha = (s: string): string => createHash('sha256').update(s).digest('hex')

export const job = (
  g: Gathered,
  code: string,
  known: List[],
  quota: number,
  tries: number,
  release: Job['release'] = null,
  dropped: List[] = [],
): Job => ({
  seed: g.number,
  quota,
  tries,
  code,
  known,
  dropped,
  release,
  entries: g.entries.map((e) => ({ miner: e.uid, block: e.block, index: e.index, lists: e.lists })),
})

/** Sends the vote. When the subnet hides votes until the next epoch, it is locked the same way entries are. */
export async function vote(
  net: Net,
  netuid: number,
  me: Uint8Array,
  shares: ReadonlyMap<number, number>,
  owner: number,
  now = Date.now() / 1000,
): Promise<{ answer: string; uids: number[]; values: number[]; opens: number | null }> {
  const w = toWeights(shares, owner),
    get = async (i: string) => whole(await net.get('subtensorModule', i, netuid)),
    version = await get('weightsVersionKey')
  if (!(await net.get('subtensorModule', 'commitRevealWeightsEnabled', netuid)))
    return {
      ...w,
      opens: null,
      answer: await net.send('subtensorModule', 'setWeights', netuid, w.uids, w.values, version),
    }
  const block = await net.head(),
    at = opensAt(
      {
        block,
        tempo: await get('tempo'),
        lastEpochBlock: await get('lastEpochBlock'),
        pendingEpochAt: await get('pendingEpochAt'),
        epochIndex: await get('subnetEpochIndex'),
        sinceLastStep: await get('blocksSinceLastStep'),
      },
      await get('revealPeriodEpochs'),
    )
  const number = roundAt(now + (at + SAFE - block) * 12) - 1,
    body = net.encode('(Bytes, Vec<u16>, Vec<u16>, u64)', [
      '0x' + Buffer.from(me).toString('hex'),
      w.uids,
      w.values,
      version,
    ])
  return {
    ...w,
    opens: at,
    answer: await net.send(
      'subtensorModule',
      'commitTimelockedWeights',
      netuid,
      '0x' + lock(body, number).toString('hex'),
      number,
      whole(await net.get('subtensorModule', 'commitRevealWeightsVersion')),
    ),
  }
}
/** The chain team's own margin: aim a few blocks past the opening block. */
const SAFE = 3

/** A release as the network publishes it, and the fingerprint of the unpacked file that was played. */
export interface Played {
  name: string
  sha256: string
  file: string
}
/** What everybody may see, and all it takes to work the round out again (replay.ts). A list that breaks the real code is named by its fingerprint only. */
export function publicRecord(
  round: number,
  g: Gathered,
  a: Answer,
  code: Played,
  known: Collection,
  vote: { uids: number[]; values: number[]; answer: string },
  waiting: Played | null = null,
  found: Fixed | null = null,
  before: Played | null = null,
) {
  // A list that was never played to the end may break the real code too, so only lists found to be sound are repeated.
  const unsound = new Set([...a.alarms, ...a.void].map((x) => `${x.miner}/${x.list}`)),
    { dropped, ...collection } = known,
    // A seal opened before its time may still break the code that runs today.
    early = (l: unknown) => isOpening(l) && JSON.stringify(l.found) !== JSON.stringify(found?.list)
  return {
    round,
    closed: closeTime(round),
    drand: { round: closes(round), randomness: g.number, signature: g.signature },
    code,
    /** The release that ran when the round opened, if a new one went live during it. */
    before,
    waiting,
    collection,
    /** Lists the collection no longer holds, as far as they are like one sent this round. */
    dropped: related(g.entries.flatMap((e) => e.lists) as List[], dropped?.map((k) => k.list) ?? []),
    owner: g.owner,
    quota: a.quota,
    tries: a.tries,
    hidden: hiddenIn(a),
    places: a.places,
    entries: g.entries.map((e) => ({
      uid: e.uid,
      hotkey: e.hotkey,
      block: e.block,
      index: e.index,
      lists: e.lists.map((l, i) => (unsound.has(`${e.uid}/${i}`) || early(l) ? { sealed: sha(JSON.stringify(l)) } : l)),
    })),
    void: [...g.void, ...a.void.map((v) => ({ uid: v.miner, list: v.list, why: v.why }))],
    alarms: a.alarms.length,
    paid: a.paid,
    missed: a.missed,
    already: a.known,
    release: a.release,
    found,
    vote,
  }
}
