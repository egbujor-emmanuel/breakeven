/** One round, from the chain's opened boxes to a locked weight vote. The key stays here; strangers' lists are played next door (sandbox.ts). */
import { createHash } from 'node:crypto'
import type { List } from '../../engine/src/list.ts'
import { closes, closeTime } from './clock.ts'
import { unpack } from './entry.ts'
import { opensAt } from './epoch.ts'
import { lock, realPulse, roundAt } from './lock.ts'
import { whole, type Net } from './net.ts'
import type { Answer, Job } from './referee.ts'
import { toWeights } from './weights.ts'

export interface Sent {
  uid: number
  hotkey: string
  block: number
  index: number
  lists: unknown[]
}
export interface Gathered {
  number: string
  signature: string
  owner: number
  hotkeys: Map<number, string>
  entries: Sent[]
  void: { uid: number; why: string }[]
}
const sha = (s: string): string => createHash('sha256').update(s).digest('hex'),
  bytes = (h: string): Uint8Array => new Uint8Array(Buffer.from(h.replace(/^0x/, ''), 'hex'))

/** The public random number for a round, or null if the chain does not have it yet. */
export async function pulse(net: Net, round: number): Promise<{ number: string; signature: string } | null> {
  const p = await net.get('drand', 'pulses', closes(round))
  if (!p || whole(p.round) !== closes(round)) return null
  if (!realPulse(closes(round), bytes(p.signature), bytes(p.randomness)))
    throw new Error(`random number ${closes(round)} on the chain was not signed by drand`)
  return { number: String(p.randomness).slice(2), signature: String(p.signature).slice(2) }
}
/** Everybody's opened entry for one round. The chain opened them; nobody handed us anything.
 *  A validator that comes late, when the miner has already sent the next entry, looks at the chain as it stood when this one opened, so it reaches the same answer. */
export async function gather(net: Net, netuid: number, round: number): Promise<Gathered | null> {
  const p = await pulse(net, round)
  if (!p) return null
  const n = whole(await net.get('subtensorModule', 'subnetworkN', netuid)),
    ownerKey = await net.get('subtensorModule', 'subnetOwnerHotkey', netuid),
    out: Gathered = { ...p, owner: -1, hotkeys: new Map(), entries: [], void: [] }
  for (let uid = 0; uid < n; uid++) {
    const hotkey = String(await net.get('subtensorModule', 'keys', netuid, uid))
    out.hotkeys.set(uid, hotkey)
    if (hotkey === ownerKey) out.owner = uid
    const opened = ((await net.get('commitments', 'revealedCommitments', netuid, hotkey)) ?? []) as [string, number][],
      mine = opened
        .map(([h, at]) => ({ box: bytes(h), at: whole(at) }))
        .filter(({ box: b }) => b.length > 14 && Buffer.from(b).readUInt32LE(0) === round),
      boxes = mine.map((m) => m.box)
    if (!boxes.length) continue
    const late = async (b: number) => (await net.madeAt(b)) >= closeTime(round)
    let block = whole(await net.get('commitments', 'lastCommitment', netuid, hotkey))
    if (await late(block))
      block = whole(await net.was(Math.max(...mine.map((m) => m.at)), 'commitments', 'lastCommitment', netuid, hotkey))
    try {
      if (await late(block)) throw new Error('sent after the round closed')
      out.entries.push({ uid, hotkey, block, index: 0, lists: unpack(boxes, round, hotkey) })
    } catch (e: any) {
      out.void.push({ uid, why: String(e.message).slice(0, 200) })
    }
  }
  if (out.owner < 0) throw new Error("the subnet owner's key is not on the subnet, so nothing could be burned")
  // Two entries in the same block: the public random number decides who counts as first.
  const tie = (e: Sent) => sha(`${p.number}/${e.hotkey}`)
  ;[...out.entries]
    .sort((a, b) => a.block - b.block || (tie(a) < tie(b) ? -1 : 1))
    .forEach((e, i) => {
      e.index = i
    })
  return out
}
export const job = (
  g: Gathered,
  code: string,
  known: List[],
  quota: number,
  tries: number,
  release: Job['release'] = null,
): Job => ({
  seed: g.number,
  quota,
  tries,
  code,
  known,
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
  known: List[],
  vote: { uids: number[]; values: number[]; answer: string },
  waiting: Played | null = null,
) {
  const secret = new Set(a.alarms.map((x) => `${x.miner}/${x.list}`))
  return {
    round,
    closed: closeTime(round),
    drand: { round: closes(round), randomness: g.number, signature: g.signature },
    code,
    waiting,
    collection: known,
    owner: g.owner,
    quota: a.quota,
    tries: a.tries,
    hidden: a.paid.length + a.missed.length,
    places: a.places,
    entries: g.entries.map((e) => ({
      uid: e.uid,
      hotkey: e.hotkey,
      block: e.block,
      index: e.index,
      lists: e.lists.map((l, i) => (secret.has(`${e.uid}/${i}`) ? { sealed: sha(JSON.stringify(l)) } : l)),
    })),
    void: [...g.void, ...a.void.map((v) => ({ uid: v.miner, list: v.list, why: v.why }))],
    alarms: a.alarms.length,
    paid: a.paid,
    missed: a.missed,
    already: a.known,
    release: a.release,
    vote,
  }
}
/** Every sound list the chain opened joins the public collection, so nobody can be paid for sending it again. */
export const learned = (g: Gathered, a: Answer): List[] =>
  a.joins.map((p) => g.entries.find((e) => e.uid === p.miner)!.lists[p.list] as List)
export const grown = (g: Gathered, a: Answer, known: readonly List[]): List[] => {
  const all = [...known, ...learned(g, a)]
  return a.keep ? a.keep.map((i) => all[i]!) : all
}
