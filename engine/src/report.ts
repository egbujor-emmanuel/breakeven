/** The one page a keyholder reads before signing: whose money does this release change, and do the books still balance? */
import type { Chain, Spec } from './chain.ts'
import type { List } from './list.ts'
import { compare, type Book, type Change, type Compared } from './release.ts'
import { coins, exact, sayStep } from './words.ts'

export interface Named {
  name: string
  list: List
}
export interface Row extends Named, Compared {}
export interface Finding {
  name: string
  change: Change
  shortest: List
}
export type Verdict = 'chain stops' | 'books off' | 'money moves' | 'same'
export interface Report {
  verdict: Verdict
  rows: Row[]
  idle: Compared
  found: Finding[]
  added: string[]
  removed: string[]
  fixed: Book[]
  broken: { name: string; book: Book }[]
}

const size = (n: bigint): bigint => (n < 0n ? -n : n),
  diff = (c: Change): bigint => c.after - c.before
export const biggest = (cs: readonly Change[]): Change | undefined =>
  cs.reduce<Change | undefined>((m, c) => (!m || size(diff(c)) > size(diff(m)) ? c : m), undefined)
export const IDLE: List = [['wait', 14]]
/** How many times bigger than the everyday drift a change must be before we blame the action instead of the clock. */
const ABOVE_DRIFT = 10n,
  FINDINGS = 3

/** Drop steps, then shorten waits, for as long as the same thing still shows. */
export function shortest(list: List, shows: (l: List) => boolean): List {
  let best = list
  for (let i = best.length - 1; i >= 0 && best.length > 1; i--) {
    const less = best.filter((_, j) => j !== i)
    if (shows(less)) best = less
  }
  for (let i = 0; i < best.length; i++)
    if (best[i]![0] === 'wait' && best[i]![1] !== 1) {
      const less = best.map((s, j) => (j === i ? (['wait', 1] as const) : s))
      if (shows(less)) best = less
    }
  return best
}
export function verdict(rows: readonly Compared[]): Verdict {
  if (rows.some((r) => r.outcome === 'halts new')) return 'chain stops'
  if (rows.some((r) => r.books.some((b) => b.after !== 0n))) return 'books off'
  return rows.some((r) => r.changes.length || r.answers.length) ? 'money moves' : 'same'
}
const actions = (s: Spec): Set<string> =>
  new Set(Object.entries(s.api.tx).flatMap(([p, calls]) => Object.keys(calls).map((c) => `${p}.${c}`)))

export function report(world: Chain, a: Spec, b: Spec, lists: readonly Named[]): Report {
  const idle = compare(world, a, b, IDLE),
    rows = lists.map((n) => ({ ...n, ...compare(world, a, b, n.list) })),
    drift = size(diff(biggest(idle.changes) ?? { who: '', what: '', before: 0n, after: 0n }))
  const real = rows
    .flatMap((r) => {
      const top = biggest(r.changes)
      return top && size(diff(top)) > drift * ABOVE_DRIFT ? [{ r, top }] : []
    })
    .sort((x, y) => (size(diff(y.top)) > size(diff(x.top)) ? 1 : -1))
    .slice(0, FINDINGS)
  const found = real.map(({ r, top }) => {
    const same = (l: List) => {
      const c = compare(world, a, b, l).changes.find((x) => x.who === top.who && x.what === top.what)
      return !!c && size(diff(c)) * 2n >= size(diff(top)) && diff(c) > 0n === diff(top) > 0n
    }
    const short = shortest(r.list, same)
    return {
      name: r.name,
      shortest: short,
      change: compare(world, a, b, short).changes.find((x) => x.who === top.who && x.what === top.what)!,
    }
  })
  const A = actions(a),
    B = actions(b),
    all = [idle, ...rows]
  return {
    verdict: verdict(all),
    rows,
    idle,
    found,
    added: [...B].filter((x) => !A.has(x)),
    removed: [...A].filter((x) => !B.has(x)),
    fixed: idle.books.filter((x) => x.before && x.after === 0n),
    broken: [{ name: 'nothing happens', ...idle }, ...rows].flatMap((r) =>
      r.books.filter((x) => x.after !== 0n).map((book) => ({ name: r.name, book })),
    ),
  }
}

export interface Side {
  name: string
  version: number
  sha256: string
}
const plural = (n: number, w: string): string => `${n} ${w}${n === 1 ? '' : 's'}`,
  bookName = (b: string): string =>
    ({ coins: 'wallet coins', stake: 'staked TAO' })[b] ?? b.replace('subnet', 'subnet ')
const money = (c: Change): string =>
  c.what === 'coins' ? 'TAO in the wallet' : c.what.replace(/ with (.*)_h[a-z0-9]$/, ' with $1')
export const HEADLINE: Record<Verdict, string> = {
  'chain stops': 'ASK FIRST. The new release stops the chain.',
  'books off': 'ASK FIRST. On the new release the money does not add up.',
  'money moves': 'Books balance. Some people end up with a different amount.',
  same: 'Books balance. On every list we played, everybody ends up with the same money.',
}
/** Plain text, so it reads the same in a terminal, a chat and a pull request. */
export function page(r: Report, from: Side, to: Side, seconds: number, spec: Spec): string {
  const both = r.rows.filter((x) => x.outcome === 'both').length,
    out: string[] = [],
    say = (s = '') => out.push(s)
  say(`${from.name} -> ${to.name}`)
  say(HEADLINE[r.verdict])
  say()
  say(
    `Played ${plural(both, 'list')} of money actions on both releases, from the same starting point, in ${seconds.toFixed(0)} seconds.`,
  )
  say(
    `The new release accepted ${r.rows.reduce((n, x) => n + x.accepted[0], 0)} of the ${r.rows.reduce((n, x) => n + x.accepted[1], 0)} actions; a refused action is part of the test too.`,
  )
  const halts = r.rows.filter((x) => x.outcome === 'halts new')
  if (halts.length) {
    say()
    say('Stops the chain:')
    for (const h of halts) say(`  ${h.name}: ${h.why}`)
  }
  say()
  say('Do the books balance on the new release?')
  if (!r.broken.length) say('  Yes, on every list.')
  for (const { name, book } of r.broken.slice(0, 5))
    say(`  No. ${bookName(book.book)} is out by ${exact(book.after)} (${name}).`)
  for (const b of r.fixed)
    say(`  Fixed by this release: ${bookName(b.book)} was out by ${exact(b.before!)}, now exact.`)
  say()
  say('Whose money changes?')
  if (r.idle.changes.length) {
    const t = biggest(r.idle.changes)!
    say(
      `  Even with nobody doing anything, ${plural(r.idle.changes.length, 'balance')} move${r.idle.changes.length === 1 ? 's' : ''} slightly. Largest: ${t.who}, ${money(t)}, by ${exact(diff(t))}.`,
    )
  }
  if (!r.found.length)
    say(
      r.idle.changes.length
        ? '  No action adds anything beyond that.'
        : both
          ? "  Nobody's."
          : '  Nothing could be compared.',
    )
  for (const f of r.found) {
    const d = diff(f.change)
    say(
      `  ${f.change.who === 'Pool' ? 'A pool' : f.change.who} ends with ${exact(d)} ${d < 0n ? 'less' : 'more'}: ${money(f.change)}, ${coins(f.change.before)} -> ${coins(f.change.after)}. Shortest way to see it:`,
    )
    f.shortest.forEach((s, i) => say(`    ${i + 1}. ${sayStep(s, spec)}`))
  }
  const other = r.rows.filter((x) => x.answers.length)
  if (other.length) {
    say()
    say('Actions that now get a different answer:')
    for (const x of other.slice(0, 5))
      for (const a of x.answers.slice(0, 2))
        say(`  ${sayStep(x.list[a.step]!, spec)}: was "${a.before}", now "${a.after}"`)
  }
  const some = (xs: string[]) => xs.slice(0, 12).join(', ') + (xs.length > 12 ? ` and ${xs.length - 12} more` : '')
  if (r.added.length || r.removed.length) {
    say()
    if (r.added.length) say(`New actions: ${some(r.added)}`)
    if (r.removed.length) say(`Removed actions: ${some(r.removed)}`)
  }
  const alone = r.rows.filter((x) => x.outcome === 'new action').length
  if (alone)
    say(
      `${alone} more ${alone === 1 ? 'list uses' : 'lists use'} an action the old release does not have. Played on the new release only, books checked.`,
    )
  const gone = r.rows.filter((x) => x.outcome === 'removed action')
  for (const g of gone.slice(0, 5)) say(`No longer possible: ${g.name} (${g.why}).`)
  say()
  for (const s of [from, to]) say(`${s.name}  version ${s.version}  sha256 ${s.sha256}`)
  return out.join('\n') + '\n'
}
