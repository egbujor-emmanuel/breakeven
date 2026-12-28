/** The validator's loop: wait for a round to close, bring the collection up to date, score the round, vote, publish the record. */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'
import { closeTime, openRound, readTime } from './clock.ts'
import { beginning, catchUp, digest, prove, type Collection } from './collection.ts'
import { CODE, corpus, folder, keepCollection, newestCollection, PRIVATE, save, say } from './disk.ts'
import { gather } from './gather.ts'
import { hotkey } from './keys.ts'
import { live, type Net } from './net.ts'
import { playRound } from './referee.ts'
import { job, publicRecord, vote, type Played } from './validator.ts'
import { codeAt, waiting, type Code } from './watch.ts'

/** Up to TRIES mistakes are hidden in a round; the first QUOTA that somebody catches each pay one share. */
export const QUOTA = 8,
  TRIES = 40
/** Seconds. SETTLE: wait after the reading block, so every node agrees on it. PLAY: the longest a round may be played. */
const SETTLE = 36,
  PLAY = 3000,
  PAUSE = 30,
  /** How long to keep asking whether a new release was waiting, before voting without that part. */
  PATIENCE = 1800,
  VOTES = 4

const codeOf = (round: number): Promise<Code> => codeAt(CODE, closeTime(round))

/** Brings the collection up to a round, from the newest copy here or from the subnet's first day. */
export async function upTo(net: Net, netuid: number, round: number, players?: number): Promise<Collection> {
  const from = newestCollection(netuid, round) ?? (await beginning(net, netuid, corpus()))
  return catchUp(from, {
    net,
    netuid,
    to: round,
    code: codeOf,
    seconds: PLAY,
    players,
    each: (c) => {
      keepCollection(netuid, c)
      say(`round ${c.round}: ${c.lists.length} lists in the collection, ${digest(c).slice(0, 12)}`)
    },
  })
}

const played = (c: Code): Played => ({
  name: c.name,
  sha256: c.sha256,
  file: createHash('sha256').update(fs.readFileSync(c.file)).digest('hex'),
})
/** The code the main network ran when the round closed, and the release that was waiting then. */
async function codeFor(round: number): Promise<{ live: Code; next: Code | null }> {
  const closed = closeTime(round)
  try {
    return await waiting(CODE, closed)
  } catch (e: any) {
    if (Date.now() / 1000 < closed + PATIENCE) throw e
    say('could not find out whether a release was waiting:', e.message)
    return { live: await codeAt(CODE, closed), next: null }
  }
}

async function settle(net: Net, netuid: number, round: number, me: Uint8Array, players?: number): Promise<void> {
  const g = await gather(net, netuid, round)
  if (!g) return say(`round ${round} cannot be read yet`)
  if (g.owner < 0) throw new Error("the subnet owner's key is not on the subnet, so nothing could be burned")
  const code = await codeFor(round),
    known = await upTo(net, netuid, round - 1, players)
  say(
    `round ${round}: ${g.entries.length} entries, ${g.void.length} void, code ${code.live.name}${code.next ? `, ${code.next.name} waiting` : ''}`,
  )
  const release = code.next && { old: code.live.file, new: code.next.file },
    lists = known.lists.map((k) => k.list),
    found = await prove(known, g, codeOf, PLAY),
    finder = found && { miner: g.entries.find((e) => e.hotkey === found.by)!.uid },
    a = await playRound({ ...job(g, code.live.file, lists, QUOTA, TRIES, release), found: finder }, PLAY, players),
    shares = new Map(a.shares)
  let v = await vote(net, netuid, me, shares, g.owner)
  for (let i = 1; v.answer !== 'ok' && i < VOTES; i++) {
    say('vote refused:', v.answer)
    await rest(PAUSE * 1000 * i)
    v = await vote(net, netuid, me, shares, g.owner)
  }
  if (a.alarms.length)
    save(
      path.join(PRIVATE, `alarm-${netuid}-${round}.json`),
      a.alarms.map((x) => ({
        ...x,
        hotkey: g.hotkeys.get(x.miner),
        list: g.entries.find((e) => e.uid === x.miner)!.lists[x.list],
      })),
    )
  save(
    recordOf(netuid, round),
    publicRecord(round, g, a, played(code.live), known, v, code.next && played(code.next), found),
  )
  say(
    `round ${round}: ${a.paid.length} bugs paid, ${a.missed.length} missed, ${a.alarms.length} alarms, vote ${v.answer}`,
  )
  await upTo(net, netuid, round, players)
}
const recordOf = (netuid: number, round: number): string => path.join(folder(netuid), 'records', `${round}.json`)

export async function validate(netuid: number, keyFile: string, url: string, players?: number): Promise<never> {
  const key = await hotkey(keyFile)
  for (;;) {
    const round = openRound() - 1,
      ready = Date.now() / 1000 >= readTime(round) + SETTLE
    if (ready && !fs.existsSync(recordOf(netuid, round)))
      try {
        const net = await live(url, key)
        try {
          await settle(net, netuid, round, key.publicKey, players)
        } finally {
          await net.close()
        }
      } catch (e: any) {
        say(`round ${round}:`, e.message)
      }
    await rest(PAUSE * 1000)
  }
}
