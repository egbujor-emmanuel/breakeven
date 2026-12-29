/** Everything there is to know about a finished round, worked out from the chain and the official releases alone. No key, nothing private: the validator votes on it, and anybody can check that vote (check.ts). */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { closeTime, newRules } from './clock.ts'
import { beginning, catchUp, digest, prove, type Collection } from './collection.ts'
import { CODE, corpus, keepCollection, newestCollection, say } from './disk.ts'
import { gather, type Gathered } from './gather.ts'
import type { Net } from './net.ts'
import { playRound, type Answer } from './referee.ts'
import type { Fixed } from './reports.ts'
import { job, type Played } from './validator.ts'
import { between, codeAt, waiting, type Code } from './watch.ts'

/** Up to TRIES mistakes are hidden in a round; the first QUOTA that somebody catches each pay one share. */
export const QUOTA = 8,
  TRIES = 40
/** Seconds. PLAY: the longest a round may be played. PATIENCE: how long to keep asking about a new release, before voting without that part. */
const PLAY = 3000,
  PATIENCE = 1800

const codeOf = (round: number): Promise<Code> => codeAt(CODE, closeTime(round)),
  releases = (after: number, upTo: number): Promise<Code[]> => between(CODE, after, upTo)

/** Brings the collection up to a round, from the newest copy here or from the subnet's first day. */
export async function upTo(
  net: Net,
  netuid: number,
  round: number,
  players?: number,
  fromStart = false,
): Promise<Collection> {
  const from = newestCollection(netuid, round, fromStart) ?? (await beginning(net, netuid, corpus()))
  return catchUp(from, {
    net,
    netuid,
    to: round,
    code: codeOf,
    releases,
    seconds: PLAY,
    players,
    each: (c) => {
      keepCollection(netuid, c, fromStart)
      say(`round ${c.round}: ${c.lists.length} lists in the collection, ${digest(c).slice(0, 12)}`)
    },
  })
}

const played = (c: Code): Played => ({
  name: c.name,
  sha256: c.sha256,
  file: createHash('sha256').update(fs.readFileSync(c.file)).digest('hex'),
})
/** `live`: the code the main network ran when the round closed. `before`: the code it ran when the round opened, if a release went live in between.
 *  Both come from the chain, so every validator finds the same. `next` belongs to the older rounds of subnet 809: a release that was still waiting when they closed. */
interface Ran {
  live: Code
  before: Code | null
  next: Code | null
}
/** The release a round compares with, if a new one went live since it opened. */
export const newSince = (was: Code, live: Code): Code | null => (was.version < live.version ? was : null)
async function codeFor(netuid: number, round: number): Promise<Ran> {
  const closed = closeTime(round)
  try {
    if (!newRules(netuid, round)) return { ...(await waiting(CODE, closed)), before: null }
    const [live, was] = await Promise.all([codeAt(CODE, closed), codeAt(CODE, closeTime(round - 1))])
    return { live, before: newSince(was, live), next: null }
  } catch (e: any) {
    if (Date.now() / 1000 < closed + PATIENCE) throw e
    say('could not find out whether there was a new release:', e.message)
    return { live: await codeAt(CODE, closed), before: null, next: null }
  }
}

export interface Work {
  g: Gathered
  live: Played
  before: Played | null
  next: Played | null
  known: Collection
  found: Fixed | null
  a: Answer
}
/** Null while the chain has not reached the block a round is read at. */
export async function work(
  net: Net,
  netuid: number,
  round: number,
  players?: number,
  fromStart = false,
): Promise<Work | null> {
  const g = await gather(net, netuid, round)
  if (!g) return null
  if (g.owner < 0) throw new Error("the subnet owner's key is not on the subnet, so nothing could be burned")
  const code = await codeFor(netuid, round),
    known = await upTo(net, netuid, round - 1, players, fromStart)
  say(
    `round ${round}: ${g.entries.length} entries, ${g.void.length} void, code ${code.live.name}${code.before ? `, new since ${code.before.name}` : ''}${code.next ? `, ${code.next.name} waiting` : ''}`,
  )
  const release = code.before
      ? { old: code.before.file, new: code.live.file }
      : code.next && { old: code.live.file, new: code.next.file },
    lists = known.lists.map((k) => k.list),
    found = await prove(known, g, codeOf, releases, PLAY),
    finder = found && { miner: g.entries.find((e) => e.hotkey === found.by)!.uid },
    a = await playRound(
      { ...job(g, code.live.file, lists, QUOTA, TRIES, release, known.dropped?.map((k) => k.list)), found: finder },
      PLAY,
      players,
    )
  return {
    g,
    live: played(code.live),
    before: code.before && played(code.before),
    next: code.next && played(code.next),
    known,
    found,
    a,
  }
}
