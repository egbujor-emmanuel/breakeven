/** npm run miner -- --net 7 --key hotkey.json --lists my-lists.json
 *  npm run miner -- --net 7 --key hotkey.json --lists my-lists.json --search 600 --about Stake    (keeps searching, one entry a round)
 *  npm run validator -- --net 7 --key hotkey.json
 *  npm run watch                                   (no key: compares a waiting release with the live code) */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { setTimeout as rest } from 'node:timers/promises'
import type { List } from '../../engine/src/list.ts'
import { Runtime } from '../../engine/src/runtime.ts'
import { Spec } from '../../engine/src/chain.ts'
import { makeWorld } from '../../engine/src/world.ts'
import { check } from '../../engine/src/cli.ts'
import { closeTime, openRound } from './clock.ts'
import { hotkey } from './keys.ts'
import { sendEntry, sortOut } from './miner.ts'
import { live } from './net.ts'
import { playRound } from './referee.ts'
import { alone } from './sandbox.ts'
import { gather, job, grown, publicRecord, vote } from './validator.ts'
import { fits, QUIET } from './miner.ts'
import { liveCode, waiting } from './watch.ts'

const ROOT = fileURLToPath(new URL('../..', import.meta.url)),
  CODE = path.join(ROOT, 'runtimes'),
  TEST = 'wss://test.finney.opentensor.ai:443'
/** Up to TRIES mistakes are hidden in a round; the first QUOTA that somebody catches each pay one share. */
const GUARD = '--disable-sigusr1',
  QUOTA = 8,
  TRIES = 40,
  SETTLE = 120,
  PLAY = 3000,
  VOTES = 4,
  PAUSE = 30
const LAST_CALL = 300
const say = (...a: unknown[]) => console.log(new Date().toLocaleTimeString('en-GB'), ...a),
  read = <T>(f: string, or: T): T => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : or)
const save = (f: string, v: unknown) => {
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f + '.part', JSON.stringify(v, null, 1))
  fs.renameSync(f + '.part', f)
}

const fromFile = (f: string): List[] =>
    (JSON.parse(fs.readFileSync(f, 'utf8')) as (List | { list: List })[]).map((x) => ('list' in x ? x.list : x)),
  START = () => fromFile(path.join(ROOT, 'corpus/lists.json'))

async function mine(netuid: number, keyFile: string, listFile: string, url: string): Promise<void> {
  const key = await hotkey(keyFile),
    raw = fromFile(listFile),
    code = await liveCode(CODE),
    spec = await Spec.load(Runtime.limited(new Uint8Array(fs.readFileSync(code.file))))
  const { send, jackpot, bad } = sortOut(spec, makeWorld(spec, true), raw)
  for (const b of bad) say('left out:', b)
  if (jackpot.length) {
    const f = path.join(ROOT, 'private', `jackpot-${Date.now()}.json`)
    save(f, jackpot)
    say(
      `${jackpot.length} of your lists break the live chain code. Not sent. Saved in ${f}. Report them to the Bittensor team and tell nobody else.`,
    )
  }
  if (!send.length) return say('nothing to send')
  const net = await live(url, key)
  try {
    const r = await sendEntry(net, netuid, key.address, send)
    say(
      `round ${r.round}: ${r.answer === 'ok' ? `${fits(send).length} of ${send.length} lists locked on chain in ${r.bytes} bytes; they open ${new Date(closeTime(r.round) * 1000).toLocaleTimeString('en-GB')}` : 'refused: ' + r.answer}`,
    )
  } finally {
    await net.close()
  }
}
interface Member {
  key: string
  about?: string
  lists?: string
}
/** One entry a round for each member, one after another, so several miners can share a small computer. */
async function hunt(netuid: number, crew: readonly Member[], seconds: number, url: string): Promise<never> {
  const keys = await Promise.all(crew.map((m) => hotkey(m.key))),
    sent = new Map<number, number>()
  for (;;) {
    const round = openRound(),
      since = Date.now() / 1000 - closeTime(round - 1),
      i = crew.findIndex((_, n) => sent.get(n) !== round)
    if (i < 0 || since < QUIET) {
      await rest(PAUSE * 1000)
      continue
    }
    const key = keys[i]!,
      me = crew[i]!,
      left = closeTime(round) - Date.now() / 1000 - LAST_CALL,
      waiting = crew.filter((_, n) => sent.get(n) !== round).length
    sent.set(i, round)
    if (left <= 0) continue
    try {
      const code = await liveCode(CODE),
        known = read<List[]>(path.join(ROOT, 'data', String(netuid), 'collection.json'), START()),
        seeds = me.lists ? fromFile(me.lists) : [],
        time = Math.min(seconds, left / waiting)
      const { send, jackpot, said } = await alone(code.file, time + LAST_CALL, 'search', {
        known,
        seeds,
        about: me.about ?? null,
        seed: round ^ (key.publicKey[0]! << 8),
        seconds: time,
      })
      for (const t of said) say(key.address.slice(0, 6), t)
      if (jackpot.length) {
        save(path.join(ROOT, 'private', `jackpot-${round}-${key.address.slice(0, 6)}.json`), jackpot)
        say(`${jackpot.length} lists break the live chain code. Kept private.`)
      }
      if (!send.length) continue
      const net = await live(url, key)
      try {
        const r = await sendEntry(net, netuid, key.address, send)
        say(key.address.slice(0, 6), `round ${r.round}: ${r.answer}, ${send.length} lists, ${r.bytes} bytes`)
      } finally {
        await net.close()
      }
    } catch (e: any) {
      say(key.address.slice(0, 6), `round ${round}:`, e.message)
    }
  }
}
const played = (c: { name: string; sha256: string; file: string }) => ({
  name: c.name,
  sha256: c.sha256,
  file: createHash('sha256').update(fs.readFileSync(c.file)).digest('hex'),
})
async function settle(
  net: Awaited<ReturnType<typeof live>>,
  netuid: number,
  round: number,
  me: Uint8Array,
  data: string,
  players?: number,
): Promise<void> {
  const g = await gather(net, netuid, round)
  if (!g) return say(`round ${round}: the random number is not on the chain yet`)
  const known = read<List[]>(path.join(data, 'collection.json'), START()),
    w = await waiting(CODE).catch(async (e) => {
      say('could not look for a waiting release:', e.message)
      return { live: await liveCode(CODE), next: null }
    })
  say(
    `round ${round}: ${g.entries.length} entries, ${g.void.length} void, code ${w.live.name}${w.next ? `, ${w.next.name} waiting` : ''}`,
  )
  const a = await playRound(
    job(g, w.live.file, known, QUOTA, TRIES, w.next && { old: w.live.file, new: w.next.file }),
    PLAY,
    players,
  )
  let v = await vote(net, netuid, me, new Map(a.shares), g.owner)
  for (let i = 1; v.answer !== 'ok' && i < VOTES; i++) {
    say('vote refused:', v.answer)
    await rest(PAUSE * 1000 * i)
    v = await vote(net, netuid, me, new Map(a.shares), g.owner)
  }
  save(
    path.join(data, 'records', `${round}.json`),
    publicRecord(round, g, a, played(w.live), known, v, w.next && played(w.next)),
  )
  if (a.alarms.length)
    save(
      path.join(ROOT, 'private', `alarm-${netuid}-${round}.json`),
      a.alarms.map((x) => ({
        ...x,
        hotkey: g.hotkeys.get(x.miner),
        list: g.entries.find((e) => e.uid === x.miner)!.lists[x.list],
      })),
    )
  save(path.join(data, 'collection.json'), grown(g, a, known))
  say(
    `round ${round}: ${a.paid.length} bugs paid, ${a.missed.length} missed, ${a.alarms.length} alarms, vote ${v.answer}`,
  )
}
async function validate(netuid: number, keyFile: string, url: string, players?: number): Promise<never> {
  const key = await hotkey(keyFile),
    data = path.join(ROOT, 'data', String(netuid))
  for (;;) {
    const round = openRound() - 1,
      ready = closeTime(round) + SETTLE - Date.now() / 1000
    if (!fs.existsSync(path.join(data, 'records', `${round}.json`)) && ready <= 0)
      try {
        const net = await live(url, key)
        try {
          await settle(net, netuid, round, key.publicKey, data, players)
        } finally {
          await net.close()
        }
      } catch (e: any) {
        say(`round ${round}:`, e.message)
      }
    await rest(PAUSE * 1000)
  }
}
async function watch(): Promise<void> {
  const w = await waiting(CODE)
  say(`live: ${w.live.name}`)
  if (!w.next) return say('no newer official release is waiting')
  const { text } = await check(w.live.file, w.next.file, read(path.join(ROOT, 'corpus/lists.json'), []))
  console.log(text)
}
const {
    positionals: [what],
    values: o,
  } = parseArgs({
    allowPositionals: true,
    options: {
      net: { type: 'string' },
      key: { type: 'string' },
      lists: { type: 'string' },
      search: { type: 'string' },
      about: { type: 'string' },
      crew: { type: 'string' },
      players: { type: 'string' },
      url: { type: 'string', default: TEST },
    },
  }),
  netuid = Number(o.net)
const need = (ok: unknown) => {
  if (!ok) {
    console.error(
      'usage:\n  npm run miner --     --net <number> --key <hotkey file> --lists <json file> [--search <seconds a round>] [--about <words in action names>]\n  npm run miner --     --net <number> --crew <json file: [{key, about, lists}]> --search <seconds each>\n  npm run validator -- --net <number> --key <hotkey file> [--players <programs that replay lists at the same time>]\n  npm run watch',
    )
    process.exit(1)
  }
}
if (what !== 'watch' && !process.execArgv.includes(GUARD)) {
  console.error(
    `Start it with npm run miner or npm run validator, or add ${GUARD} after node.\nWithout it, any program on this computer could switch on the debugger and read the key.`,
  )
  process.exit(1)
}
if (what === 'watch') await watch()
else if (what === 'miner' && o.search) {
  need(netuid > 0 && (o.key || o.crew) && Number(o.search) > 0)
  await hunt(
    netuid,
    o.crew ? read<Member[]>(o.crew, []) : [{ key: o.key!, about: o.about, lists: o.lists }],
    Number(o.search),
    o.url!,
  )
} else if (what === 'miner') {
  need(netuid > 0 && o.key && o.lists)
  await mine(netuid, o.key!, o.lists!, o.url!)
} else if (what === 'validator') {
  need(netuid > 0 && o.key)
  await validate(netuid, o.key!, o.url!, o.players ? Number(o.players) : undefined)
} else need(false)
