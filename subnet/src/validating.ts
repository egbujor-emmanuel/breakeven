/** The validator's loop: wait for a round to close, bring the collection up to date, score the round, vote, publish the record. */
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'
import { closeTime, openRound, readTime } from './clock.ts'
import { folder, PRIVATE, save, say } from './disk.ts'
import { hotkey } from './keys.ts'
import { live, type Net } from './net.ts'
import { hiddenIn } from './referee.ts'
import { upTo, work } from './scoring.ts'
import { publicRecord, vote } from './validator.ts'

/** Seconds. SETTLE: wait after the reading block, so every node agrees on it. */
const SETTLE = 36,
  PAUSE = 30,
  SLOWEST = 10

async function settle(net: Net, netuid: number, round: number, me: Uint8Array, players?: number): Promise<void> {
  const w = await work(net, netuid, round, players)
  if (!w) return say(`round ${round} cannot be read yet`)
  const { g, a } = w,
    shares = new Map(a.shares)
  let v = await vote(net, netuid, me, shares, g.owner)
  for (let i = 1; v.answer !== 'ok' && Date.now() / 1000 < closeTime(round + 1); i++) {
    say('vote refused:', v.answer)
    await rest(PAUSE * 1000 * Math.min(i, SLOWEST))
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
  save(recordOf(netuid, round), publicRecord(round, g, a, w.live, w.known, v, w.next, w.found, w.before))
  say(
    `round ${round}: ${hiddenIn(a)} hidden, ${a.paid.length} bugs paid, ${a.known.length} caught before, ${a.missed.length} missed, ${a.alarms.length} alarms, vote ${v.answer}`,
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
