/** Two lists are related when one has all the actions of the other in the same order, whoever does them and whatever the amounts.
 *  Somebody who sends an old list again with other numbers, or with a step added or left out, sends a related one. */
import type { List } from '../../engine/src/list.ts'

const actions = (l: unknown): string[] =>
  Array.isArray(l) ? l.flatMap((s) => (Array.isArray(s) && s[0] !== 'wait' ? [String(s[1])] : [])) : []
function holds(long: readonly string[], short: readonly string[]): boolean {
  let at = 0
  for (const a of long) if (a === short[at]) at++
  return at === short.length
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
