/** The miner's two ways of working: send a file of lists once, or keep searching and send one entry a round. */
import { setTimeout as rest } from 'node:timers/promises'
import type { List } from '../../engine/src/list.ts'
import { closeTime, openRound, QUIET } from './clock.ts'
import { CODE, keepSent, listsIn, PRIVATE, say, sentFor } from './disk.ts'
import { findsOf, keepFinds, keepOpened, notes } from './finds.ts'
import { hotkey } from './keys.ts'
import { fits, sendEntry } from './miner.ts'
import { live, type Net } from './net.ts'
import { alone } from './sandbox.ts'
import { upTo } from './scoring.ts'
import { liveCode, type Code } from './watch.ts'

/** Seconds. LAST_CALL: stop searching this long before the close, so the entry still gets on the chain. */
const LAST_CALL = 300,
  PAUSE = 30,
  FIX_TIME = 300,
  SORT_TIME = 900
const clock = (seconds: number): string => new Date(seconds * 1000).toLocaleTimeString('en-GB')

async function online<T>(url: string, key: Parameters<typeof live>[1], work: (net: Net) => Promise<T>): Promise<T> {
  const net = await live(url, key)
  try {
    return await work(net)
  } finally {
    await net.close()
  }
}

export async function sendOnce(netuid: number, keyFile: string, listFile: string, url: string): Promise<void> {
  const key = await hotkey(keyFile),
    code = await liveCode(CODE),
    { send, jackpot, bad } = await alone(code.file, SORT_TIME, 'sort', { lists: listsIn(listFile) })
  for (const b of bad) say('left out:', b)
  if (jackpot.length) keep(key.address, jackpot, code)
  const r = await online(url, key, async (net) => {
    const about = await notesFor(net, netuid, key.address, code)
    return send.length || about.length ? sendEntry(net, netuid, key.address, send, undefined, about) : null
  })
  if (!r) return say('nothing to send')
  if (r.answer !== 'ok') return say(`round ${r.round}: refused: ${r.answer}`)
  keepOpened(key.address, r.notes)
  say(`round ${r.round}: ${fits(send).length} of ${send.length} lists locked on chain in ${r.bytes} bytes`)
  say(`they open at ${clock(closeTime(r.round))}`)
}
/** A list that breaks the real code never goes out as it is. */
function keep(hotkey: string, lists: readonly List[], code: Code): void {
  if (!keepFinds(hotkey, lists, code)) return
  say(`${lists.length} lists break the live chain code. They are not sent. They are kept in ${PRIVATE}.`)
  say('Report them to the Bittensor team in private and tell nobody else. Only a seal goes on the chain.')
  say('When a release with the fix is live, this program opens the seal and half the round is yours.')
}
async function notesFor(net: Net, netuid: number, hotkey: string, code: Code): ReturnType<typeof notes> {
  const finds = findsOf(hotkey)
  if (!finds.length) return []
  const chain = await upTo(net, netuid, openRound() - 1)
  return notes(hotkey, finds, chain, code, (f) =>
    alone(code.file, FIX_TIME, 'fixed', { old: f.file, new: code.file, list: f.list }),
  )
}

export interface Member {
  key: string
  about?: string
  lists?: string
}
/** One entry a round for each member, one after another, so several miners can share a small computer. */
export async function hunt(netuid: number, crew: readonly Member[], seconds: number, url: string): Promise<never> {
  const keys = await Promise.all(crew.map((m) => hotkey(m.key))),
    sent = new Map(keys.map((k, n) => [n, sentFor(netuid, k.address)]))
  for (;;) {
    const round = openRound(),
      waiting = crew.flatMap((_, n) => (sent.get(n) === round ? [] : [n])),
      next = waiting[0]
    if (next === undefined || Date.now() / 1000 - closeTime(round - 1) < QUIET) {
      await rest(PAUSE * 1000)
      continue
    }
    const me = crew[next]!,
      key = keys[next]!,
      name = key.address.slice(0, 6),
      left = closeTime(round) - Date.now() / 1000 - LAST_CALL,
      time = Math.min(seconds, left / waiting.length)
    sent.set(next, round)
    if (left <= 0) continue
    try {
      const code = await liveCode(CODE),
        collection = await online(url, undefined, (net) => upTo(net, netuid, round - 1)),
        { send, jackpot, said } = await alone(code.file, time + LAST_CALL, 'search', {
          known: collection.lists.map((k) => k.list),
          seeds: me.lists ? listsIn(me.lists) : [],
          about: me.about ?? null,
          seed: round ^ (key.publicKey[0]! << 8),
          seconds: time,
        })
      for (const t of said) say(name, t)
      if (jackpot.length) keep(key.address, jackpot, code)
      const r = await online(url, key, async (net) => {
        const about = await notesFor(net, netuid, key.address, code)
        return send.length || about.length ? sendEntry(net, netuid, key.address, send, undefined, about) : null
      })
      if (r?.answer === 'ok') {
        keepSent(netuid, key.address, r.round)
        keepOpened(key.address, r.notes)
      }
      if (r) say(name, `round ${r.round}: ${r.answer}, ${send.length} lists, ${r.bytes} bytes`)
    } catch (e: any) {
      say(name, `round ${round}:`, e.message)
      // A lost connection must not cost the round: it is tried again for as long as an entry can still get in.
      sent.set(next, round - 1)
      await rest(PAUSE * 1000)
    }
  }
}
