/** The one page a keyholder reads before signing: whose money does this release change, and do the books still balance? */
import type { Chain, Spec } from './chain.ts'
import { LIMITS, type List } from './list.ts'
import { compare, type Book, type Change, type Compared } from './release.ts'
import { coins, exact, isMoney, purseName, sayStep } from './words.ts'

export interface Named {
  name: string
  list: List
  /** Who sent it, if a miner did. */
  by?: string
}
export interface Row extends Named, Compared {}
export interface Finding {
  name: string
  by?: string
  change: Change
  shortest: List
  /** Everything else of this person's that came out different by at least a tenth as much. Money that only sits somewhere else must never read as money lost. */
  also: Change[]
  /** The first step the two releases answer differently: refused now and allowed before, or the other way round. */
  turned?: { step: number; now: 'refused' | 'allowed' }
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
  FINDINGS = 3,
  ANSWERS = 5

/** Two waits in a row read better as one. */
const joined = (l: List): List =>
  l.reduce<List>((out, s) => {
    const last = out.at(-1),
      blocks = last?.[0] === 'wait' && s[0] === 'wait' ? (last[1] as number) + (s[1] as number) : 0
    return blocks && blocks <= LIMITS.wait ? [...out.slice(0, -1), ['wait', blocks]] : [...out, s]
  }, [])
/** Drop steps, big pieces first, then join and shorten waits, for as long as the same thing still shows. */
export function shortest(list: List, shows: (l: List) => boolean): List {
  let best = list
  for (let size = Math.ceil(best.length / 2); ; size = Math.ceil(size / 2)) {
    for (let end = best.length; end > 0; end -= size) {
      const less = best.filter((_, j) => j < end - size || j >= end)
      if (less.length && less.length < best.length && shows(less)) best = less
    }
    if (size === 1) break
  }
  const less = joined(best)
  if (less.length < best.length && shows(less)) best = less
  for (let i = 0; i < best.length; i++) {
    if (best[i]![0] !== 'wait') continue
    const waiting = (blocks: number): List => best.map((s, j) => (j === i ? ['wait', blocks] : s)),
      blocks = best[i]![1] as number
    // One block if that is enough; otherwise halve it for as long as that still shows it.
    if (blocks > 1 && shows(waiting(1))) best = waiting(1)
    else for (let n = blocks >> 1; n > 1 && shows(waiting(n)); n >>= 1) best = waiting(n)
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

/** `played`: the comparisons, if they were already made elsewhere, in the order of `lists`. */
export function report(
  world: Chain,
  a: Spec,
  b: Spec,
  lists: readonly Named[],
  played: readonly Compared[] = lists.map((n) => compare(world, a, b, n.list)),
): Report {
  const idle = compare(world, a, b, IDLE),
    rows = lists.map((n, i) => ({ ...n, ...played[i]! })),
    drift = size(diff(biggest(idle.changes.filter((c) => isMoney(c.what))) ?? { who: '', what: '', before: 0n, after: 0n }))
  const real = rows
    .flatMap((r) => {
      const top = biggest(r.changes.filter((c) => isMoney(c.what)))
      return top && size(diff(top)) > drift * ABOVE_DRIFT ? [{ r, top }] : []
    })
    .sort((x, y) => (size(diff(y.top)) > size(diff(x.top)) ? 1 : -1))
  const found: Finding[] = [],
    told = new Set<string>(),
    kinds = (l: List) => l.map((s) => (s[0] === 'wait' ? 'wait' : s[1]))
  for (const { r, top } of real) {
    if (found.length === FINDINGS) break
    const has = new Set(kinds(r.list))
    // The same person, the same money and the same actions as one already on the page: no need to shorten it to know.
    if (
      found.some(
        (f) => f.change.who === top.who && f.change.what === top.what && kinds(f.shortest).every((k) => has.has(k)),
      )
    )
      continue
    const alike = (c: Change | undefined) =>
        !!c && size(diff(c)) * 2n >= size(diff(top)) && diff(c) > 0n === diff(top) > 0n,
      at = (cs: readonly Change[]) => cs.find((x) => x.who === top.who && x.what === top.what),
      same = (l: List) => alike(at(compare(world, a, b, l).changes)),
      // Of all the lists that show this, start from the one with the fewest steps: it is the quickest to shorten.
      easy = real.reduce((m, x) => (x.r.list.length < m.r.list.length && alike(at(x.r.changes)) ? x : m), { r, top }).r
    const short = shortest(easy.list, same),
      kind = kinds(short).join()
    if (told.has(kind)) continue // the same cause, seen again by another list
    told.add(kind)
    const seen = compare(world, a, b, short),
      change = at(seen.changes)!,
      turned = seen.answers.find((x) => (x.before === 'ok') !== (x.after === 'ok'))
    found.push({
      name: easy.name,
      by: easy.by,
      shortest: short,
      change,
      also: seen.changes
        .filter((c) => c !== change && c.who === change.who && isMoney(c.what) && size(diff(c)) * 10n >= size(diff(change)))
        .sort((x, y) => (size(diff(y)) > size(diff(x)) ? 1 : -1)),
      ...(turned ? { turned: { step: turned.step, now: turned.after === 'ok' ? 'allowed' : 'refused' } } : {}),
    })
  }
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
const money = (c: Change): string => purseName(c.what)
/** What happened to somebody, in one sentence. Only an amount that changed alone is told as more or less. */
function told(f: Finding): string {
  const who = f.change.who === 'Pool' ? 'A pool' : f.change.who,
    d = diff(f.change),
    { turned } = f
  if (turned)
    return `${who} is ${turned.now} step ${turned.step + 1}, which the old release ${turned.now === 'refused' ? 'allowed' : 'refused'}.`
  if (f.also.length) return `${who} has the money in different places.`
  return `${who} ends with ${exact(d)} ${d < 0n ? 'less' : 'more'}: ${money(f.change)}, ${coins(f.change.before)} -> ${coins(f.change.after)}.`
}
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
    say(`  ${told(f)}${f.by ? ` Found by ${f.by}.` : ''} Shortest way to see it:`)
    f.shortest.forEach((s, i) => say(`    ${i + 1}. ${sayStep(s, spec)}`))
    if (f.turned || f.also.length)
      for (const c of [f.change, ...f.also])
        say(`    Afterwards, ${money(c)}: ${coins(c.before)} -> ${coins(c.after)}`)
  }
  const other = r.rows.filter((x) => x.answers.length)
  if (other.length) {
    say()
    say('Actions that now get a different answer:')
    // Many lists can meet the same new answer; each action and answer is told once.
    const told = new Set<string>()
    for (const x of other)
      for (const a of x.answers) {
        const what = `${x.list[a.step]![1]}: was "${a.before}", now "${a.after}"`
        if (told.has(what) || told.size === ANSWERS) continue
        told.add(what)
        say(
          `  ${sayStep(x.list[a.step]!, spec)}: was "${a.before}", now "${a.after}"${x.by ? ` (found by ${x.by})` : ''}`,
        )
      }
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
