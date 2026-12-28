/** Every result has its own address, so it can be sent to somebody, checked, and come back to. A link is a stranger's data: anything odd in it is refused. */
import { LIMITS, OPEN_PALLETS, type List, type Step } from '../../engine/src/list.ts'
import { FORMS, formOf, PEOPLE, type Field } from './forms.ts'
import { PAIRS, type PairId } from './protocol.ts'
export interface Place { pair: PairId; which: number; list: List }

const MOST = 6_000
const FITS: Record<Field, (v: unknown) => boolean> = {
  amount: (v) => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) || (typeof v === 'string' && /^\d{1,19}$/.test(v)),
  net: (v) => v === 0 || v === 2 || v === 3,
  person: (v) => PEOPLE.some((p) => v === `@${p}`),
  hotkey: (v) => PEOPLE.some((p) => v === `@${p}_hk`),
}
/** The engine checks every value again before it plays anything. This only decides what the page is willing to show. */
const plain = (v: unknown, depth = 0): boolean => v === null || typeof v === 'boolean' || FITS.amount(v) || FITS.person(v) || FITS.hotkey(v) || (Array.isArray(v) && depth < 3 && v.length <= LIMITS.vector && v.every((x) => plain(x, depth + 1)))
const known = (action: unknown): boolean => typeof action === 'string' && /^[a-zA-Z]{1,30}\.[a-zA-Z0-9]{1,40}$/.test(action) && (OPEN_PALLETS as readonly string[]).includes(action.split('.')[0]!)
function isStep(s: unknown): s is Step {
  if (!Array.isArray(s)) return false
  if (s[0] === 'wait') return s.length === 2 && Number.isInteger(s[1]) && s[1] >= 1 && s[1] <= LIMITS.wait
  if (!PEOPLE.some((p) => p === s[0]) || !known(s[1]) || s.length > 12 || !s.slice(2).every((v) => plain(v))) return false
  const form = Object.hasOwn(FORMS, s[1]) ? formOf(s as unknown as Step) : undefined
  return !form || (s.length === form.start.length + 2 && form.parts.every((p) => typeof p === 'string' || FITS[p[1]](s[p[0] + 2])))
}
const waits = (l: List): number => l.reduce((n, s) => n + (s[0] === 'wait' ? Number(s[1]) : 0), 0)

export const toLink = ({ pair, which, list }: Place): string => `#${new URLSearchParams({ on: pair, ...(pair === 'hidden' ? { hidden: String(which) } : {}), list: JSON.stringify(list) })}`
/** `hidden` is how many mistakes the page has to choose from. */
export function fromLink(hash: string, hidden: number): Place | null {
  if (hash.length < 2 || hash.length > MOST) return null
  const q = new URLSearchParams(hash.slice(1)), pair = PAIRS.find((p) => p.id === q.get('on'))?.id, which = pair === 'hidden' ? Number(q.get('hidden') ?? NaN) : 0
  if (!pair || !Number.isInteger(which) || which < 0 || which >= hidden) return null
  try {
    const list: unknown = JSON.parse(q.get('list') ?? '')
    return Array.isArray(list) && list.length > 0 && list.length <= LIMITS.steps && list.every(isStep) && waits(list) <= LIMITS.blocks ? { pair, which, list } : null
  } catch { return null }
}
