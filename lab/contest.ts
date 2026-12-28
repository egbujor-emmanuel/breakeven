/** Do many miners find more hidden bugs than one free tool? Rules fixed before the first run:
 *  - every side gets the same search budget (BUDGET list runs) and the same number of entries (ENTRIES);
 *  - one     : one general coverage-guided tool, no knowledge of Bittensor
 *  - copies  : the same tool, four copies with different luck (does splitting alone help?)
 *  - crowd   : four specialists, each knowing one corner of Bittensor
 *  - informed: one tool that starts with everything all four specialists know (the ceiling for a single searcher)
 *  - bugs are drawn by seed, only after all entries are locked, from places any side's entries reach.
 *  Round 1: 60 bugs. Crowd 19, one tool 15: too close to call (sign test 0.22).
 *  Round 2, fixed before it ran: the next 240 bugs of the same draw, same locked entries, counted on their own.
 *            The crowd wins only if it catches more than the one tool with chance below 0.05. No further rounds after it.
 *  node contest.ts search <side> <miner>   |   feel <part> <parts>   |   score <part> <parts> <bugs> */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Runtime } from '../engine/src/runtime.ts'
import { Spec } from '../engine/src/chain.ts'
import { makeWorld } from '../engine/src/world.ts'
import { Hideout } from '../engine/src/planted.ts'
import { judge, onReal, type Real } from '../engine/src/judge.ts'
import { actions, mutate, randomList, rng } from '../engine/src/random.ts'
import { checkList, type List } from '../engine/src/list.ts'
import { SPECIALISTS } from './specialists.ts'

export const BUDGET = 1200,
  ENTRIES = 40,
  BUG_SEED = 20261228,
  SIDES = { one: 1, copies: 4, crowd: 4, informed: 1 } as const
const here = path.dirname(fileURLToPath(import.meta.url)),
  out = path.join(here, 'out')
fs.mkdirSync(out, { recursive: true })
const wasm = fs.readFileSync(path.join(here, '../runtimes/v603.wasm')),
  spec = await Spec.load(Runtime.limited(wasm)),
  world = makeWorld(spec),
  hideout = new Hideout(spec, wasm)
interface Entry {
  list: List
  seen: number[]
}
const [, , mode, a = '', b = '0', n = '0'] = process.argv,
  started = Date.now(),
  secs = () => ((Date.now() - started) / 1000).toFixed(0) + 's'

/** Keep the lists that together reach the most places. The same choice rule for every side. */
function choose(pool: Entry[], count: number): Entry[] {
  const left = [...pool],
    got = new Set<number>(),
    picked: Entry[] = []
  while (picked.length < count && left.length) {
    let best = 0,
      gain = -1
    left.forEach((e, i) => {
      let g = 0
      for (const s of e.seen) if (!got.has(s)) g++
      if (g > gain) {
        gain = g
        best = i
      }
    })
    const [e] = left.splice(best, 1)
    for (const s of e!.seen) got.add(s)
    picked.push(e!)
  }
  return picked
}
function search(side: keyof typeof SIDES, miner: number): void {
  const miners = SIDES[side],
    budget = BUDGET / miners,
    who = Object.values(SPECIALISTS)[miner]!,
    r = rng(1000 * (Object.keys(SIDES).indexOf(side) + 1) + miner)
  const menu = actions(spec, side === 'crowd' ? (x) => who.menu.test(x.replace('subtensorModule.', '')) : undefined)
  const seeds =
    side === 'crowd' ? who.seeds : side === 'informed' ? Object.values(SPECIALISTS).flatMap((s) => s.seeds) : []
  const pool: Entry[] = [],
    got = new Set<number>()
  for (let i = 0; i < budget; i++) {
    const list =
      i < seeds.length
        ? checkList(spec, seeds[i])
        : pool.length < 5 || !r(8)
          ? randomList(r, spec, menu)
          : mutate(r, spec, menu, pool[r(pool.length)]!.list, pool[r(pool.length)]!.list)
    const { seen, answers, off } = hideout.footprints(world, list)
    if (off.length || answers[0]?.startsWith('stopped')) {
      fs.appendFileSync(
        path.join(out, 'real-alarms.jsonl'),
        JSON.stringify({ side, miner, i, off, answers, list }) + '\n',
      )
      console.log('REAL CODE ALARM', off, answers[0])
    }
    let fresh = 0
    for (const s of seen)
      if (!got.has(s)) {
        got.add(s)
        fresh++
      }
    if (fresh || i < seeds.length) pool.push({ list, seen: [...seen] })
    if (i % 50 === 49)
      console.log(`${side} ${miner}: ${i + 1}/${budget}, ${got.size} places, ${pool.length} kept, ${secs()}`)
  }
  const entries = choose(pool, ENTRIES / miners)
  fs.writeFileSync(
    path.join(out, `${side}-${miner}.json`),
    JSON.stringify({ side, miner, budget, places: got.size, entries }),
  )
  console.log(`${side} ${miner}: locked ${entries.length} entries, ${secs()}`)
}
/** Which places would change a number during each locked entry (exact; see withDifferences). Saves scoring from playing lists that cannot catch a bug. */
function feel(part: number, parts: number): void {
  const files = Object.entries(SIDES).flatMap(([side, m]) => Array.from({ length: m }, (_, i) => `${side}-${i}`))
  let k = 0
  for (const f of files)
    (JSON.parse(fs.readFileSync(path.join(out, f + '.json'), 'utf8')).entries as Entry[]).forEach((e, i) => {
      const to = path.join(out, 'felt', `${f}-${i}.json`)
      if (k++ % parts === part && !fs.existsSync(to)) {
        fs.mkdirSync(path.dirname(to), { recursive: true })
        fs.writeFileSync(to, JSON.stringify([...hideout.felt(world, e.list)]))
      }
    })
  console.log('felt done', secs())
}
function score(part: number, parts: number, bugs: number, skip = 0): void {
  const sides = Object.entries(SIDES).map(([side, m]) => ({
    side,
    entries: Array.from({ length: m }, (_, i) =>
      (JSON.parse(fs.readFileSync(path.join(out, `${side}-${i}.json`), 'utf8')).entries as Entry[]).map((e, j) => ({
        ...e,
        miner: i,
        set: new Set<number>(JSON.parse(fs.readFileSync(path.join(out, 'felt', `${side}-${i}-${j}.json`), 'utf8'))),
        real: undefined as Real | undefined,
      })),
    ).flat(),
  }))
  const reach = [...new Set(sides.flatMap((s) => s.entries.flatMap((e) => e.seen)))].sort((x, y) => x - y),
    r = rng(BUG_SEED),
    drawn = new Set<number>()
  while (drawn.size < Math.min(bugs, reach.length)) drawn.add(reach[r(reach.length)]!)
  const file = path.join(out, `${skip ? 'round2' : 'score'}-${part}.jsonl`)
  if (!fs.existsSync(file)) fs.writeFileSync(file, '')
  const done = new Set(
    fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l).id as number),
  ) // a restart carries on; the seed draws the same bugs
  let k = 0
  for (const id of drawn) {
    if (k++ < skip || (k - 1) % parts !== part || done.has(id)) continue
    const broken = hideout.planted(id),
      row: Record<string, unknown> = { id, fn: hideout.sites[id]!.name }
    for (const s of sides) {
      let hit: unknown = null,
        tried = 0
      for (const e of s.entries)
        if (e.set.has(id)) {
          tried++
          e.real ??= onReal(world, e.list)
          const v = judge(world, e.list, broken, e.real)
          if (v.caught) {
            hit = { miner: e.miner, why: v.why }
            break
          }
        }
      row[s.side] = { tried, hit }
    }
    fs.appendFileSync(file, JSON.stringify(row) + '\n')
    console.log(
      k,
      secs(),
      sides.map((s) => `${s.side}:${(row[s.side] as any).hit?.why ?? '-'}/${(row[s.side] as any).tried}`).join('  '),
    )
  }
}
if (mode === 'search') search(a as keyof typeof SIDES, Number(b))
else if (mode === 'feel') feel(Number(a), Number(b))
else if (mode === 'score') score(Number(a), Number(b), Number(n), Number(process.argv[6] ?? 0))
