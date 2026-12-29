/** Two lists are related when one has all the actions of the other, in any order, whoever does them and whatever the amounts.
 *  Somebody who sends an old list again with other numbers, two steps swapped, or a step added or left out, sends a related one.
 *  These lists come straight from the chain: some are not lists at all. */
import type { List } from '../../engine/src/list.ts'

const actions = (l: unknown): string[] =>
  Array.isArray(l) ? l.flatMap((s) => (Array.isArray(s) && typeof s[1] === 'string' ? [s[1]] : [])) : []
function holds(long: readonly string[], short: readonly string[]): boolean {
  const left = new Map<string, number>()
  for (const a of long) left.set(a, (left.get(a) ?? 0) + 1)
  return short.every((a) => {
    const n = left.get(a) ?? 0
    left.set(a, n - 1)
    return n > 0
  })
}
/** The most old lists worth playing against one new one. The closest in length come first, then the newest. */
export const CLOSEST = 40
export function relatedTo(list: List, old: readonly List[]): List[] {
  const mine = actions(list)
  if (!mine.length) return []
  return old
    .flatMap((l, i) => {
      const its = actions(l)
      return its.length && (holds(mine, its) || holds(its, mine)) ? [{ l, i, far: Math.abs(its.length - mine.length) }] : []
    })
    .sort((a, b) => a.far - b.far || b.i - a.i)
    .slice(0, CLOSEST)
    .map((x) => x.l)
}
/** Every old list that matters to any of these, in the old order. */
export function related(lists: readonly List[], old: readonly List[]): List[] {
  const need = new Set(lists.flatMap((l) => relatedTo(l, old)))
  return old.filter((l) => need.has(l))
}
