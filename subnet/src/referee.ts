/** Scores a round. It asks the players what each list does and never runs a list itself, so nothing a stranger wrote is ever executed next to the validator's key. */
import { score, type Entry, type Paid } from '../../engine/src/round.ts'
import type { List } from '../../engine/src/list.ts'
import type { Verdict } from '../../engine/src/report.ts'
import type { Look, Truth } from './player.ts'
import { relatedTo } from './related.ts'
import { Fatal, spare, Team } from './sandbox.ts'

export interface Job {
  seed: string
  quota: number
  tries: number
  code: string
  known: List[]
  /** Lists the collection had to drop. They still count as known. */
  dropped?: List[]
  entries: { miner: number; block: number; index: number; lists: unknown[] }[]
  release?: { old: string; new: string } | null
  /** The miner who proved a real find this round (reports.ts), if anybody did. */
  found?: { miner: number } | null
}
export interface Raise {
  level: Verdict
  miner: number
  list: number
}
export interface Answer {
  quota: number
  tries: number
  places: number
  paid: (Paid & { where: string; bug: string })[]
  known: number[]
  missed: number[]
  shares: [number, number][]
  void: { miner: number; list: number; why: string }[]
  /** Lists that break the real code. The validator seals these and never publishes the list. */
  alarms: { miner: number; list: number; why: string }[]
  /** What the public collection already shows about the new release, and who showed something worse. */
  release: { before: Verdict; raised: Raise[] } | null
}
/** How many mistakes the round hid. */
export const hiddenIn = (a: Pick<Answer, 'paid' | 'known' | 'missed'>): number =>
  a.paid.length + a.known.length + a.missed.length
/** Parts of a round's time kept back: for scoring once the entries are read, for the new release if there is one, and for closing the round. */
const PLAYING = 0.5,
  RELEASE = 0.3,
  CLOSING = 0.1,
  LAST = 0.03
const LEVELS: readonly Verdict[] = ['same', 'money moves', 'books off', 'chain stops'],
  RELEASE_SLICE = 1 / 6,
  FOUND_SLICE = 1 / 2

export async function playRound(job: Job, seconds: number, players = spare(), script?: string): Promise<Answer> {
  const team = new Team(players, job.code, seconds, script)
  try {
    return await referee(job, team, Date.now() + seconds * 1000)
  } finally {
    team.stop()
  }
}

/** What a player finds in one entry. A list that stops the player only costs its own miner. */
export async function inspect(team: Team, lists: readonly unknown[]): Promise<Look[]> {
  const had = team.looked(lists)
  if (had) return had
  try {
    const looks = await team.ask('entry', { lists: [...lists] })
    team.looked(lists, looks)
    return looks
  } catch (x) {
    if (x instanceof Fatal) return lists.map(() => ({ bad: 'the entry stopped the program that plays it' }))
    throw x
  }
}
/** The earliest entries first. When too little time is left to score what is already read, the rest is void: a part of the round paid is better than none. */
async function inspectAll(team: Team, entries: Job['entries'], time: () => boolean): Promise<Look[][]> {
  const queue = entries.map((e, n) => ({ e, n })).sort((a, b) => a.e.block - b.e.block || a.e.index - b.e.index),
    looks: Look[][] = entries.map((e) => e.lists.map(() => ({ bad: 'no time was left to play it' })))
  await Promise.all(
    Array.from({ length: team.size }, async () => {
      for (let q = queue.shift(); q && time(); q = queue.shift()) looks[q.n] = await inspect(team, q.e.lists)
    }),
  )
  return looks
}
const first = (entries: readonly Entry[]): Entry[] =>
  [...entries].sort((x, y) => x.block - y.block || x.index - y.index)
async function referee(job: Job, team: Team, end: number): Promise<Answer> {
  const begun = Date.now(),
    places = await team.open(),
    out: Pick<Answer, 'void' | 'alarms'> = { void: [], alarms: [] },
    number = new Map<List, number>(),
    felt = new Map<List, Set<number>>()
  const left = (part: number) => end - Date.now() > part * (end - begun),
    looks = await inspectAll(team, job.entries, () => left(PLAYING)),
    entries: Entry[] = job.entries.map((e, n) => ({
      ...e,
      lists: looks[n]!.flatMap((look, i) => {
        if ('aside' in look) return []
        if ('bad' in look) {
          out.void.push({ miner: e.miner, list: i, why: look.bad })
          return []
        }
        if ('alarm' in look) {
          out.alarms.push({ miner: e.miner, list: i, why: look.alarm })
          return []
        }
        number.set(look.list, i)
        felt.set(look.list, new Set(look.felt))
        return [look.list]
      }),
    }))
  if (felt.size) (await team.reach(job.known)).forEach((f, i) => felt.set(job.known[i]!, new Set(f)))
  const r = await score(
    entries,
    job.known,
    {
      reaches: (l, p) => felt.get(l)!.has(p),
      first: catcher(team),
      before: (l) => relatedTo(l, job.dropped ?? []),
      late: () => !left(job.release ? RELEASE : CLOSING),
    },
    { seed: job.seed, places, quota: job.quota, tries: job.tries },
  )
  const paid = await Promise.all(
    r.paid.map(async (p) => ({
      ...p,
      list: number.get(entries.find((e) => e.miner === p.miner)!.lists[p.list]!)!,
      ...(await team.ask('name', { place: p.place })),
    })),
  )
  const release = job.release ? await raise(job.release, job.known, entries, number, team, () => left(LAST)) : null,
    slice = (release?.raised.length ?? 0) * RELEASE_SLICE + (job.found ? FOUND_SLICE : 0),
    shares = new Map([...r.shares].map(([m, s]) => [m, s * (1 - slice)]))
  for (const x of release?.raised ?? []) shares.set(x.miner, (shares.get(x.miner) ?? 0) + RELEASE_SLICE)
  if (job.found) shares.set(job.found.miner, (shares.get(job.found.miner) ?? 0) + FOUND_SLICE)
  return {
    quota: job.quota,
    tries: job.tries,
    places,
    paid,
    known: r.known,
    missed: r.missed,
    shares: [...shares],
    ...out,
    release,
  }
}
/** The first list in the row that notices the mistake. Everybody tries the next one until nobody could still be earlier. */
function catcher(team: Team): (lists: readonly List[], place: number) => Promise<number> {
  const truths = new Map<List, Truth>()
  return async (lists, place) => {
    let best = lists.length,
      next = 0
    await Promise.all(
      Array.from({ length: Math.min(team.size, lists.length) }, async () => {
        while (next < best) {
          const i = next++,
            list = lists[i]!,
            a = await team.ask('catch', { place, list, truth: truths.get(list) ?? null }).catch((x) => {
              if (x instanceof Fatal) return null
              throw x
            })
          if (!a) continue
          truths.set(list, a.truth)
          if (a.caught && i < best) best = i
        }
      }),
    )
    return best < lists.length ? best : -1
  }
}
/** The first miner to show that a new release is worse than the public collection says is paid once per level.
 *  Null when there was no time to play the whole collection on it: then nobody can tell what is new. Of the lists sent, the earliest are played first, for as long as there is time. */
async function raise(
  pair: { old: string; new: string },
  known: readonly List[],
  entries: readonly Entry[],
  number: Map<List, number>,
  team: Team,
  time: () => boolean,
): Promise<Answer['release']> {
  // A list that stops the player shows nothing, and must not end the round for everybody else.
  const rank = (list: List) =>
    team.ask('level', { ...pair, list }).catch((x): Verdict => {
      if (x instanceof Fatal) return 'same'
      throw x
    })
  /** In order, until the time is up. A list that was not reached has no answer. */
  const ranks = async (lists: readonly List[]) => {
    const out: (number | undefined)[] = lists.map(() => undefined)
    let next = 0
    await Promise.all(
      Array.from({ length: team.size }, async () => {
        while (next < lists.length && time()) {
          const i = next++
          out[i] = LEVELS.indexOf(await rank(lists[i]!))
        }
      }),
    )
    return out
  }
  const old = await ranks([[['wait', 14]], ...known])
  if (old.includes(undefined)) return null
  let top = Math.max(...(old as number[]))
  const before = LEVELS[top]!,
    raised: Raise[] = [],
    sent = first(entries).flatMap((e) => e.lists.map((l) => ({ miner: e.miner, l }))),
    found = await ranks(sent.map((s) => s.l))
  sent.forEach((s, i) => {
    for (; top < (found[i] ?? 0); top++) raised.push({ level: LEVELS[top + 1]!, miner: s.miner, list: number.get(s.l)! })
  })
  return { before, raised }
}
