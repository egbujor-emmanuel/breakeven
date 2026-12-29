/** One round: pick hidden bugs with a random number nobody had when entries closed, then pay each bug once. */
import { createHash } from 'node:crypto'
import { lengthOf, type List } from './list.ts'

/** `block` and `index` are where the miner's hash landed on chain, so everyone agrees who was first. */
export interface Entry {
  miner: number
  block: number
  index: number
  lists: readonly List[]
}
/** `first`: which list in the row is the first to notice the mistake at this place; -1 if none does. */
export interface Play {
  reaches(list: List, place: number): boolean
  first(lists: readonly List[], place: number): Promise<number>
  /** Lists the public collection once held that are like this one. Whoever sends one again is not paid for it. */
  before?(list: List): readonly List[]
  /** No time is left to hide another mistake. */
  late?(): boolean
}
export interface Paid {
  place: number
  miner: number
  list: number
}
export interface Result {
  paid: Paid[]
  /** Mistakes a miner caught that the public collection catches too. They pay nobody. */
  known: number[]
  /** Mistakes no miner caught. */
  missed: number[]
  shares: Map<number, number>
  burned: number
}

const sha = (s: string): Buffer => createHash('sha256').update(s).digest()
/** What a miner puts on chain before the close. The salt stops anyone from guessing a short list. */
export const seal = (lists: readonly List[], salt: string): string =>
  sha(JSON.stringify({ lists, salt })).toString('hex')

/** Every place in an order fixed by the public random number. Same number, same order, on every machine. */
export function* order(seed: string, places: number): Generator<number> {
  const moved = new Map<number, number>(),
    at = (i: number) => moved.get(i) ?? i
  for (let i = 0; i < places; i++) {
    const left = BigInt(places - i),
      max = (1n << 64n) - ((1n << 64n) % left)
    let roll = max
    for (let t = 0; roll >= max; t++) roll = sha(`${seed}/${i}/${t}`).readBigUInt64BE() // reject the uneven tail, so no place is favoured
    const j = i + Number(roll % left),
      pick = at(j)
    moved.set(j, at(i))
    yield pick
  }
}

/** `known` is the public collection: a bug it already catches pays nobody. A round hides up to `tries` bugs, one after another, and the first `quota` that
 *  somebody catches each pay one share. Shares nobody earned are burned.
 *  Half the bugs go only where the collection has never been, so finding new ground pays even when the collection is large. */
export async function score(
  entries: readonly Entry[],
  known: readonly List[],
  play: Play,
  o: { seed: string; places: number; quota: number; tries: number },
): Promise<Result> {
  if (!(o.quota > 0 && o.tries >= o.quota)) throw new Error('a round hides at least as many bugs as it pays for')
  const first = [...entries].sort((a, b) => a.block - b.block || a.index - b.index),
    res: Result = { paid: [], known: [], missed: [], shares: new Map(), burned: 1 }
  const used = new Set<number>()
  for (const [untouched, until, most] of [
    [true, Math.ceil(o.quota / 2), Math.ceil(o.tries / 2)],
    [false, o.quota, o.tries],
  ] as const)
    for (const place of order(o.seed, o.places)) {
      if (res.paid.length >= until || used.size >= most || play.late?.()) break
      if (used.has(place)) continue
      const reached = first.flatMap((e) =>
        e.lists.flatMap((list, i) => (play.reaches(list, place) ? [{ e, i, list }] : [])),
      )
      if (!reached.length) continue
      const been = known.filter((l) => play.reaches(l, place)).sort((a, b) => lengthOf(a) - lengthOf(b))
      if (untouched && been.length) continue
      used.add(place)
      // The miners' few lists go first. Only when one of them catches the mistake does it matter whether the whole collection does.
      const hit =
        reached[
          await play.first(
            reached.map((r) => r.list),
            place,
          )
        ]
      if (!hit) res.missed.push(place)
      else if ((await play.first(been, place)) >= 0) res.known.push(place)
      else if ((await play.first(play.before?.(hit.list) ?? [], place)) >= 0) res.known.push(place)
      else res.paid.push({ place, miner: hit.e.miner, list: hit.i })
    }
  const tally = new Map<number, number>()
  for (const p of res.paid) tally.set(p.miner, (tally.get(p.miner) ?? 0) + 1)
  return {
    ...res,
    shares: new Map([...tally].map(([m, n]) => [m, n / o.quota])),
    burned: 1 - res.paid.length / o.quota,
  }
}

/** A collection that only grows would one day take longer to replay than a round lasts. This keeps the `most` that together reach the most of the code,
 *  then the newest. `reach`: where each list goes, oldest first. The answer is in the same order, and the same on every machine. */
export function keep(reach: readonly ReadonlySet<number>[], most: number): number[] {
  if (reach.length <= most) return reach.map((_, i) => i)
  const got = new Set<number>(),
    out = new Set<number>(),
    gain = (i: number) => {
      let n = 0
      for (const p of reach[i]!) if (!got.has(p)) n++
      return n
    }
  while (out.size < most) {
    let best = -1,
      top = 0
    for (let i = 0; i < reach.length; i++)
      if (!out.has(i)) {
        const n = gain(i)
        if (n > top) {
          best = i
          top = n
        }
      }
    if (best < 0) break
    out.add(best)
    for (const p of reach[best]!) got.add(p)
  }
  for (let i = reach.length - 1; i >= 0 && out.size < most; i--) out.add(i)
  return [...out].sort((a, b) => a - b)
}
