/** Works a finished round out on this computer and compares the result with the vote our validator cast. npm run check -- [--round <number>] [--log <file>] [--from-start]
 *  The chain has the entries, the random number and the vote; the Bittensor team has the released code. The public collection starts from the copy that comes with the code.
 *  With --from-start that copy is not used either: the collection is worked out from the subnet's first day, which takes longer. The public record is made that way. */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { openRound, readTime } from './clock.ts'
import { digest } from './collection.ts'
import { gather } from './gather.ts'
import { opensAt } from './epoch.ts'
import { blockAt, live, whole, type Net } from './net.ts'
import { hiddenIn } from './referee.ts'
import { upTo, work } from './scoring.ts'
import { toWeights } from './weights.ts'

type Votes = { uids: number[]; values: number[] }
/** The vote cast for a round, once the chain has opened it. Null before that; 'none' when the next round was read and none had been cast. */
export async function votedFor(
  net: Net,
  netuid: number,
  round: number,
): Promise<(Votes & { opened: number }) | 'none' | null> {
  const head = await net.head(),
    read = await blockAt(net, readTime(round)),
    next = await blockAt(net, readTime(round + 1)),
    until = next ?? head
  if (read === null) return null
  const at = (block: number, item: string) => net.was(block, 'subtensorModule', item, netuid),
    owner = await at(read, 'subnetOwnerHotkey'),
    n = whole(await at(read, 'subnetworkN')),
    keys = await Promise.all(
      Array.from({ length: n }, (_, uid) => net.was(read, 'subtensorModule', 'keys', netuid, uid)),
    ),
    uid = keys.indexOf(owner),
    cast = whole((await at(until, 'lastUpdate'))[uid])
  if (cast <= read) return next === null ? null : 'none'
  // The schedule as it stood when the vote was on its way, one block before it landed.
  const now = async (item: string) => whole(await at(cast - 1, item)),
    opened = opensAt(
      {
        block: cast - 1,
        tempo: await now('tempo'),
        lastEpochBlock: await now('lastEpochBlock'),
        pendingEpochAt: await now('pendingEpochAt'),
        epochIndex: await now('subnetEpochIndex'),
        sinceLastStep: await now('blocksSinceLastStep'),
      },
      await now('revealPeriodEpochs'),
    )
  if (opened + AFTER > head) return null
  const rows = (await net.was(opened + AFTER, 'subtensorModule', 'weights', netuid, uid)) as [number, number][]
  return { uids: rows.map(([u]) => u), values: rows.map(([, v]) => v), opened }
}
/** Blocks. The chain opens a vote in the first blocks of an epoch. */
const AFTER = 6

/** The last round our validator voted on. After it there is nothing to check, however long ago that was. */
export async function lastVoted(net: Net, netuid: number): Promise<number> {
  const get = (item: string, ...keys: unknown[]) => net.get('subtensorModule', item, netuid, ...keys),
    owner = await get('subnetOwnerHotkey'),
    n = whole(await get('subnetworkN')),
    keys = await Promise.all(Array.from({ length: n }, (_, uid) => get('keys', uid))),
    cast = whole((await get('lastUpdate'))[keys.indexOf(owner)])
  return openRound(await net.madeAt(cast)) - 1
}

/** One line a round. Each line carries the fingerprint of the one before it, so an earlier line cannot be changed or dropped without it showing. */
export interface Line {
  round: number
  checked: string
  agrees: boolean
  entries: number
  hidden: number
  caught: { miner: number; bug: string }[]
  collection: string
  /** Null when our validator cast no vote that round. */
  vote: Votes | null
  before: string
}
const NONE = '0'.repeat(64)
const print = (line: string): string => createHash('sha256').update(line).digest('hex')
export const linesOf = (text: string): Line[] =>
  text
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Line)
/** The first round whose line does not follow from the one before, or null. */
export function brokenAt(text: string): number | null {
  let before = NONE
  for (const l of text.split('\n').filter(Boolean)) {
    const line = JSON.parse(l) as Line
    if (line.before !== before) return line.round
    before = print(l)
  }
  return null
}
export function append(text: string, line: Omit<Line, 'before'>): string {
  const last = text.split('\n').filter(Boolean).at(-1)
  return `${text}${JSON.stringify({ ...line, before: last ? print(last) : NONE })}\n`
}

/** Null when the vote cannot be read yet, or when nobody sent an entry. */
export async function check(
  net: Net,
  netuid: number,
  round: number,
  fromStart = false,
): Promise<Omit<Line, 'before'> | null> {
  const cast = await votedFor(net, netuid, round)
  if (!cast) return null
  if (cast === 'none') {
    const before = await upTo(net, netuid, round - 1, undefined, fromStart),
      entries = (await gather(net, netuid, round))?.entries.length ?? 0
    await upTo(net, netuid, round, undefined, fromStart)
    const nothing = { hidden: 0, caught: [], vote: null }
    return { round, checked: new Date().toISOString(), agrees: false, entries, collection: digest(before), ...nothing }
  }
  const w = await work(net, netuid, round, undefined, fromStart)
  if (!w) return null
  const { uids, values } = toWeights(new Map(w.a.shares), w.g.owner)
  await upTo(net, netuid, round, undefined, fromStart)
  return {
    round,
    checked: new Date().toISOString(),
    agrees: isDeepStrictEqual([uids, values], [cast.uids, cast.values]),
    entries: w.g.entries.length,
    hidden: hiddenIn(w.a),
    caught: w.a.paid.map((p) => ({ miner: p.miner, bug: p.bug })),
    collection: digest(w.known),
    vote: { uids: cast.uids, values: cast.values },
  }
}

if (import.meta.main) {
  const { values: o } = parseArgs({
      options: {
        net: { type: 'string', default: '809' },
        round: { type: 'string' },
        log: { type: 'string' },
        most: { type: 'string', default: '1' },
        'from-start': { type: 'boolean', default: false },
        url: { type: 'string', default: 'wss://test.finney.opentensor.ai:443' },
      },
    }),
    netuid = Number(o.net),
    file = o.log && path.resolve(o.log),
    past = file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '',
    wrong = brokenAt(past)
  if (wrong !== null) throw new Error(`the log was changed: round ${wrong} does not follow from the line before it`)
  console.log('reading the test network')
  const net = await live(o.url!)
  let text = past,
    disagreed = false
  try {
    // With a log, carry on after its last line. Without one, check the newest round whose vote the chain has opened: that takes up to two rounds.
    const done = linesOf(past).at(-1)?.round,
      last = await lastVoted(net, netuid)
    let next = o.round ? Number(o.round) : done === undefined ? last : done + 1
    if (!o.round && done === undefined) for (let back = 0; back < 2 && !(await votedFor(net, netuid, next)); back++) next--
    if (next <= last) console.log(`round ${next}: playing it here, from the entries on the chain. This takes a few minutes, longer the first time`)
    if (!o.round && next > last) console.log(`nothing new: our validator last voted on round ${last}`)
    for (let i = 0; i < Number(o.most) && next <= (o.round ? openRound() - 1 : last); i++, next++) {
      const line = await check(net, netuid, next, o['from-start'])
      if (!line) {
        console.log(`round ${next}: no opened vote on the chain yet`)
        break
      }
      if (!line.vote) console.log(`MISS round ${line.round}: ${line.entries} entries, and our validator cast no vote`)
      else console.log(
        `${line.agrees ? 'ok  ' : 'NO  '} round ${line.round}: ${line.entries} entries, ${line.caught.length} of ${line.hidden} hidden mistakes caught; ${line.agrees ? 'the vote on the chain is exactly what this computer worked out' : 'THE VOTE ON THE CHAIN IS DIFFERENT'}`,
      )
      disagreed ||= !line.agrees && line.vote !== null
      text = append(text, line)
      if (file) fs.writeFileSync(file, text)
    }
  } finally {
    await net.close()
  }
  process.exitCode = disagreed ? 1 : 0
}
