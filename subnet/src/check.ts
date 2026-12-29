/** Works a finished round out from the chain alone and compares the result with the vote our validator cast. npm run check -- [--round <number>] [--log <file>]
 *  It takes nothing from us: the chain has the entries, the random number and the vote; the Bittensor team has the released code. */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { openRound, readTime } from './clock.ts'
import { digest } from './collection.ts'
import { opensAt } from './epoch.ts'
import { blockAt, live, whole, type Net } from './net.ts'
import { hiddenIn } from './referee.ts'
import { upTo, work } from './scoring.ts'
import { toWeights } from './weights.ts'

type Votes = { uids: number[]; values: number[] }
/** The vote cast for a round, once the chain has opened it. Null before that, or if none was cast. */
export async function votedFor(net: Net, netuid: number, round: number): Promise<(Votes & { opened: number }) | null> {
  const head = await net.head(),
    read = await blockAt(net, readTime(round)),
    until = (await blockAt(net, readTime(round + 1))) ?? head
  if (read === null) return null
  const at = (block: number, item: string) => net.was(block, 'subtensorModule', item, netuid),
    owner = await at(read, 'subnetOwnerHotkey'),
    n = whole(await at(read, 'subnetworkN')),
    keys = await Promise.all(
      Array.from({ length: n }, (_, uid) => net.was(read, 'subtensorModule', 'keys', netuid, uid)),
    ),
    uid = keys.indexOf(owner),
    cast = whole((await at(until, 'lastUpdate'))[uid])
  if (cast <= read) return null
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

/** One line a round. Each line carries the fingerprint of the one before it, so a line cannot be changed or dropped later without it showing. */
export interface Line {
  round: number
  checked: string
  agrees: boolean
  entries: number
  hidden: number
  caught: { miner: number; bug: string }[]
  collection: string
  vote: Votes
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
export async function check(net: Net, netuid: number, round: number): Promise<Omit<Line, 'before'> | null> {
  const cast = await votedFor(net, netuid, round)
  if (!cast) return null
  const w = await work(net, netuid, round)
  if (!w) return null
  const { uids, values } = toWeights(new Map(w.a.shares), w.g.owner)
  await upTo(net, netuid, round)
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
        url: { type: 'string', default: 'wss://test.finney.opentensor.ai:443' },
      },
    }),
    netuid = Number(o.net),
    file = o.log && path.resolve(o.log),
    past = file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '',
    wrong = brokenAt(past)
  if (wrong !== null) throw new Error(`the log was changed: round ${wrong} does not follow from the line before it`)
  const net = await live(o.url!)
  let text = past,
    disagreed = false
  try {
    // A vote opens within two rounds. With a log, carry on after its last line; without one, check the newest round that can be.
    const done = linesOf(past).at(-1)?.round,
      newest = openRound() - 2
    let next = o.round ? Number(o.round) : (done ?? newest - 1) + 1
    if (!o.round && done === undefined && !(await votedFor(net, netuid, next))) next--
    for (let i = 0; i < Number(o.most) && next <= openRound() - 1; i++, next++) {
      const line = await check(net, netuid, next)
      if (!line) {
        console.log(`round ${next}: no opened vote on the chain yet`)
        break
      }
      console.log(
        `${line.agrees ? 'ok  ' : 'NO  '} round ${line.round}: ${line.entries} entries, ${line.caught.length} of ${line.hidden} hidden mistakes caught; ${line.agrees ? 'the vote on the chain is exactly what this computer worked out' : 'THE VOTE ON THE CHAIN IS DIFFERENT'}`,
      )
      disagreed ||= !line.agrees
      text = append(text, line)
      if (file) fs.writeFileSync(file, text)
    }
  } finally {
    await net.close()
  }
  process.exitCode = disagreed ? 1 : 0
}
