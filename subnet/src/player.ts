/** Plays strangers' lists. Started by the validator as its own locked-down process: reads this repo, writes nothing, starts nothing, and never sees a key.
 *  One JSON job comes in, one JSON answer goes out. */
import fs from 'node:fs'
import { Runtime } from '../../engine/src/runtime.ts'
import { Spec } from '../../engine/src/chain.ts'
import { makeWorld } from '../../engine/src/world.ts'
import { Hideout } from '../../engine/src/planted.ts'
import { judge, onReal, type Real } from '../../engine/src/judge.ts'
import { callOf, checkList, lengthOf, type List } from '../../engine/src/list.ts'
import { BUDGET } from './entry.ts'
import { keep, score, type Entry, type Paid } from '../../engine/src/round.ts'
import { compare } from '../../engine/src/release.ts'
import { verdict, type Verdict } from '../../engine/src/report.ts'

export interface Job { seed: string; quota: number; code: string; known: List[]; entries: { miner: number; block: number; index: number; lists: unknown[] }[]; release?: { old: string; new: string } | null }
export interface Raise { level: Verdict; miner: number; list: number }
export interface Answer {
  /** How many times a list was played on a broken copy. */
  plays: number
  places: number; paid: (Paid & { where: string; bug: string })[]; known: number[]; missed: number[]; shares: [number, number][]
  void: { miner: number; list: number; why: string }[]
  /** Lists that break the real code. The validator seals these and never publishes the list. */
  alarms: { miner: number; list: number; why: string }[]
  /** What the public collection already shows about the waiting release, and who showed something worse. */
  release: { before: Verdict; raised: Raise[] } | null
  /** Which lists stay once this round's earners have joined, or null while everything still fits. */
  keep: number[] | null
}
export const COLLECTION = 200
/** The lists that earned something this round, each once, in the order they join the collection. */
export const earners = (a: Pick<Answer, 'paid' | 'release'>): { miner: number; list: number }[] => [...new Map([...a.paid, ...(a.release?.raised ?? [])].map((p) => [`${p.miner}/${p.list}`, { miner: p.miner, list: p.list }])).values()]
const LEVELS: readonly Verdict[] = ['same', 'money moves', 'books off', 'chain stops'], RELEASE_SLICE = 1 / 6
const read = async (f: string) => { const wasm = new Uint8Array(fs.readFileSync(f)); return { wasm, spec: await Spec.load(Runtime.limited(wasm)) } }

export async function run(job: Job): Promise<Answer> {
  const { wasm, spec } = await read(job.code), world = makeWorld(spec, true), hide = new Hideout(spec, wasm), out: Pick<Answer, 'void' | 'alarms'> = { void: [], alarms: [] }
  const number = new Map<List, number>(), entries: Entry[] = job.entries.map((e) => { let left = BUDGET; return {
    ...e, lists: e.lists.flatMap((raw, i) => {
      let list: List
      try { list = checkList(spec, raw); for (const s of list) if (s[0] !== 'wait') callOf(spec, s); if (lengthOf(list) > left) throw new Error(`the entry is longer than ${BUDGET} blocks`); left -= lengthOf(list) } catch (x: any) { out.void.push({ miner: e.miner, list: i, why: String(x.message).slice(0, 200) }); return [] }
      const real = judge(world, list, spec); if (real.caught) { out.alarms.push({ miner: e.miner, list: i, why: real.why! }); return [] }
      number.set(list, i); return [list]
    }),
  } })
  const felt = new Map<List, Set<number>>(), holds = new Map<List, Real>(), once = <V>(m: Map<List, V>, l: List, f: () => V): V => { let v = m.get(l); if (v === undefined) m.set(l, (v = f())); return v }
  let plays = 0, last: { place: number; spec: Spec } | null = null
  const play = {
    reaches: (l: List, p: number) => once(felt, l, () => hide.felt(world, l)).has(p),
    catches: (l: List, p: number) => { if (last?.place !== p) last = { place: p, spec: hide.planted(p) }; plays++; return judge(world, l, last.spec, once(holds, l, () => onReal(world, l))).caught },
  }
  const known = job.known.map((l) => checkList(spec, l)), r = score(entries, known, play, { seed: job.seed, places: hide.sites.length, quota: job.quota })
  const paid = r.paid.map((p) => ({ ...p, list: number.get(entries.find((e) => e.miner === p.miner)!.lists[p.list]!)!, where: hide.sites[p.place]!.name, bug: hide.sites[p.place]!.kind }))
  const release = job.release ? await raise(job, entries, number) : null, slice = (release?.raised.length ?? 0) * RELEASE_SLICE, shares = new Map([...r.shares].map(([m, s]) => [m, s * (1 - slice)]))
  for (const x of release?.raised ?? []) shares.set(x.miner, (shares.get(x.miner) ?? 0) + RELEASE_SLICE)
  const all = [...known, ...earners({ paid, release }).map((x) => entries.find((e) => e.miner === x.miner)!.lists.find((l) => number.get(l) === x.list)!)], reach = (l: List) => once(felt, l, () => hide.felt(world, l))
  return { keep: all.length > COLLECTION ? keep(all.map(reach), COLLECTION) : null, plays, places: hide.sites.length, paid, known: r.known, missed: r.missed, shares: [...shares], ...out, release }
}
/** The first miner to show that a waiting release is worse than the public collection says is paid once per level. */
async function raise(job: Job, entries: readonly Entry[], number: Map<List, number>): Promise<Answer['release']> {
  const a = await read(job.release!.old), b = await read(job.release!.new), world = makeWorld(a.spec, true), rank = (l: List) => { const v = verdict([compare(world, a.spec, b.spec, l)]); return LEVELS.indexOf(v) }
  let top = Math.max(rank([['wait', 14]]), ...job.known.map(rank)); const before = LEVELS[top]!, raised: Raise[] = []
  for (const e of [...entries].sort((x, y) => x.block - y.block || x.index - y.index)) for (const l of e.lists) { const now = rank(l); for (; top < now; top++) raised.push({ level: LEVELS[top + 1]!, miner: e.miner, list: number.get(l)! }) }
  return { before, raised }
}
if (import.meta.main) {
  const job = JSON.parse(fs.readFileSync(0, 'utf8')) as Job
  process.stdout.write(JSON.stringify(await run(job)) + '\n')
}
