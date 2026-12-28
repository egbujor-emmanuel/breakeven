/** A starter miner that looks for lists on its own: it changes old lists a little and keeps those that feel hiding places the public collection never touches.
 *  A person who knows one corner of Bittensor should beat it by adding their own starting lists. */
import type { Chain, Spec } from '../../engine/src/chain.ts'
import { judge } from '../../engine/src/judge.ts'
import { lengthOf, type List } from '../../engine/src/list.ts'
import type { Hideout } from '../../engine/src/planted.ts'
import { actions, mutate, randomList, rng } from '../../engine/src/random.ts'
import { BUDGET, MAX_LISTS, pack } from './entry.ts'

export interface Found {
  list: List
  fresh: Set<number>
}
/** Lists that together feel the most new places for their length, most useful first, within one entry's budget. */
export function pickBest(found: readonly Found[], most: number, budget = BUDGET): List[] {
  const got = new Set<number>(),
    out: List[] = [],
    worth = (f: Found) => {
      let n = 0
      for (const p of f.fresh) if (!got.has(p)) n++
      return n / lengthOf(f.list)
    }
  let room = budget,
    left = [...found]
  while (out.length < most) {
    left = left.filter((f) => lengthOf(f.list) <= room && worth(f) > 0)
    if (!left.length) break
    const best = left.reduce((a, b) => (worth(b) > worth(a) ? b : a))
    out.push(best.list)
    room -= lengthOf(best.list)
    for (const p of best.fresh) got.add(p)
    left = left.filter((f) => f !== best)
  }
  return out
}
export function search(o: {
  spec: Spec
  world: Chain
  hide: Hideout
  known: readonly List[]
  seeds: readonly List[]
  menu?: RegExp
  seed: number
  seconds: number
  say?: (s: string) => void
}): { send: List[]; jackpot: List[] } {
  const { spec, world, hide, menu } = o,
    r = rng(o.seed),
    acts = actions(spec, menu ? (n) => menu.test(n) : undefined),
    end = Date.now() + o.seconds * 1000,
    old = new Set<number>(),
    pool: Found[] = [],
    jackpot: List[] = []
  for (const l of o.known) for (const p of hide.felt(world, l)) old.add(p)
  const seen = new Set(old),
    bases = [...o.seeds, ...o.known]
  let tried = 0
  while (Date.now() < end) {
    const from = pool.length && r(3) ? pool[r(pool.length)]!.list : bases[r(Math.max(1, bases.length))],
      list =
        tried < o.seeds.length
          ? o.seeds[tried]!
          : !from || !r(6)
            ? randomList(r, spec, acts)
            : mutate(r, spec, acts, from, bases[r(bases.length)] ?? from)
    tried++
    const felt = hide.felt(world, list),
      fresh = new Set([...felt].filter((p) => !old.has(p)))
    if (![...fresh].some((p) => !seen.has(p))) continue
    if (judge(world, list, spec).caught) {
      jackpot.push(list)
      continue
    }
    for (const p of fresh) seen.add(p)
    pool.push({ list, fresh })
  }
  let send = pickBest(pool, MAX_LISTS)
  while (send.length > 1)
    try {
      pack(send, 1, 'size check')
      break
    } catch {
      send = send.slice(0, -1)
    }
  o.say?.(
    `tried ${tried} lists, ${seen.size - old.size} hiding places the collection never touches, sending ${send.length}`,
  )
  return { send, jackpot }
}
