/** Scores a round. It asks the players what each list does and never runs a list itself, so nothing a stranger wrote is ever executed next to the validator's key. */
import { keep, score, type Entry, type Paid } from '../../engine/src/round.ts'
import type { List } from '../../engine/src/list.ts'
import type { Verdict } from '../../engine/src/report.ts'
import type { Look, Truth } from './player.ts'
import { Fatal, spare, Team } from './sandbox.ts'

export interface Job { seed: string; quota: number; tries: number; code: string; known: List[]; entries: { miner: number; block: number; index: number; lists: unknown[] }[]; release?: { old: string; new: string } | null }
export interface Raise { level: Verdict; miner: number; list: number }
export interface Answer {
  quota: number; tries: number; places: number; paid: (Paid & { where: string; bug: string })[]; known: number[]; missed: number[]; shares: [number, number][]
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

export async function playRound(job: Job, seconds: number, players = spare(), script?: string): Promise<Answer> { const team = new Team(players, job.code, seconds, script); try { return await referee(job, team) } finally { team.stop() } }

async function referee(job: Job, team: Team): Promise<Answer> {
  const places = await team.open(), out: Pick<Answer, 'void' | 'alarms'> = { void: [], alarms: [] }, number = new Map<List, number>(), felt = new Map<List, Set<number>>()
  const looks = await Promise.all(job.entries.map((e) => team.ask('entry', { lists: e.lists }).catch((x): Look[] => { if (x instanceof Fatal) return e.lists.map(() => ({ bad: 'the entry stopped the program that plays it' })); throw x }))), entries: Entry[] = job.entries.map((e, n) => ({
    ...e, lists: looks[n]!.flatMap((look, i) => {
      if ('bad' in look) { out.void.push({ miner: e.miner, list: i, why: look.bad }); return [] }
      if ('alarm' in look) { out.alarms.push({ miner: e.miner, list: i, why: look.alarm }); return [] }
      number.set(look.list, i); felt.set(look.list, new Set(look.felt)); return [look.list]
    }),
  }))
  if (felt.size) await Promise.all(job.known.map(async (l) => felt.set(l, new Set(await team.ask('felt', { list: l })))))
  const r = await score(entries, job.known, { reaches: (l, p) => felt.get(l)!.has(p), first: catcher(team) }, { seed: job.seed, places, quota: job.quota, tries: job.tries })
  const paid = await Promise.all(r.paid.map(async (p) => ({ ...p, list: number.get(entries.find((e) => e.miner === p.miner)!.lists[p.list]!)!, ...(await team.ask('name', { place: p.place })) })))
  const release = job.release ? await raise(job.release, job.known, entries, number, team) : null, slice = (release?.raised.length ?? 0) * RELEASE_SLICE, shares = new Map([...r.shares].map(([m, s]) => [m, s * (1 - slice)]))
  for (const x of release?.raised ?? []) shares.set(x.miner, (shares.get(x.miner) ?? 0) + RELEASE_SLICE)
  const all = [...job.known, ...earners({ paid, release }).map((x) => entries.find((e) => e.miner === x.miner)!.lists.find((l) => number.get(l) === x.list)!)]
  return { keep: all.length > COLLECTION ? keep(all.map((l) => felt.get(l)!), COLLECTION) : null, quota: job.quota, tries: job.tries, places, paid, known: r.known, missed: r.missed, shares: [...shares], ...out, release }
}
/** The first list in the row that notices the mistake. Everybody tries the next one until nobody could still be earlier. */
function catcher(team: Team): (lists: readonly List[], place: number) => Promise<number> {
  const truths = new Map<List, Truth>()
  return async (lists, place) => {
    let best = lists.length, next = 0
    await Promise.all(Array.from({ length: Math.min(team.size, lists.length) }, async () => {
      while (next < best) { const i = next++, list = lists[i]!, a = await team.ask('catch', { place, list, truth: truths.get(list) ?? null }).catch((x) => { if (x instanceof Fatal) return null; throw x }); if (!a) continue; truths.set(list, a.truth); if (a.caught && i < best) best = i }
    }))
    return best < lists.length ? best : -1
  }
}
/** The first miner to show that a waiting release is worse than the public collection says is paid once per level. */
async function raise(pair: { old: string; new: string }, known: readonly List[], entries: readonly Entry[], number: Map<List, number>, team: Team): Promise<Answer['release']> {
  const ranks = (lists: readonly List[]) => Promise.all(lists.map(async (list) => LEVELS.indexOf(await team.ask('level', { ...pair, list }))))
  let top = Math.max(...(await ranks([[['wait', 14]], ...known]))); const before = LEVELS[top]!, raised: Raise[] = [], sent = [...entries].sort((x, y) => x.block - y.block || x.index - y.index).flatMap((e) => e.lists.map((l) => ({ miner: e.miner, l }))), found = await ranks(sent.map((s) => s.l))
  sent.forEach((s, i) => { for (; top < found[i]!; top++) raised.push({ level: LEVELS[top + 1]!, miner: s.miner, list: number.get(s.l)! }) })
  return { before, raised }
}
