/** Turns the engine's answer into one sentence and a few rows of money. */
import { coins, isMoney, purseName } from '../../engine/src/words.ts'
import type { Pair, Result } from './protocol.ts'
export interface Line { label: string; old: string; new: string; /** Which side does not add up. Only that one is shown in red. */ out: readonly [old: boolean, new: boolean] }
/** One amount that came out different, for the drawing. */
export interface Gap { label: string; amount: string; size: number }
export interface Told { mood: 'level' | 'off' | 'stopped' | 'changed'; tilt: number; sentence: string; next: string; lines: Line[]; more: number; gaps: Gap[] }

const BOOKS = ['coins', 'stake', 'subnet2', 'subnet3'] as const, MOST = 3, BLOCKS = 3, ALSO = 10n
const abs = (n: bigint): bigint => (n < 0n ? -n : n)
export const amount = (n: bigint): string => coins(abs(n))
const unit = (w: string): string => (w === 'coins' || /TAO/.test(purseName(w)) ? 'TAO' : 'coins')
const label = (b: string): string => ({ coins: 'TAO in wallets', stake: 'TAO in the pools' })[b] ?? `Subnet ${b.replace('subnet', '')} coins`
const thing = (b: string): string => ({ coins: 'TAO', stake: 'TAO in the pools' })[b] ?? `of subnet ${b.replace('subnet', '')}'s coins`
const state = (n: bigint): string => (n === 0n ? 'Adds up' : `${amount(n)} ${n < 0n ? 'missing' : 'too many'}`)
/** "stake on subnet 2 with Dave_hk" is just "stake, subnet 2" when Dave holds it himself. */
const what = (who: string, w: string): string => (w === 'coins' ? 'wallet' : / on subnet \d+, /.test(w) ? purseName(w) : w.replace(/ on (subnet \d+|root)/, ', $1').replace(/ with (\w+?)_h\w$/, (_, h) => (h === who ? '' : ` with ${h}`)))
/** For the sentence. The table keeps every digit. */
const about = (n: bigint): string => { const whole = 10_000_000n, a = abs(n); if (a < 1_000_000_000n) return amount(n); const r = ((a + whole / 2n) / whole) * whole; return (r === a ? '' : 'about ') + coins(r) }
const big = (s: string): string => s[0]!.toUpperCase() + s.slice(1)
/** One unit out tips the page a little; the size of the amount does the rest, on a log scale. */
export const tiltOf = (n: bigint): number => (n === 0n ? 0 : (n < 0n ? -1 : 1) * Math.min(2.6, 0.7 + (abs(n).toString().length / 20) * 1.9))

/** `refused`: one sentence for each action the chain turned down. `actions`: how many the list has. */
export function explain(r: Result, pair: Pair, refused: readonly string[] = [], actions = Infinity): Told {
  const hidden = pair.id === 'hidden', off = r.books.map((b) => ({ ...b, n: BigInt(b.after) })).filter((b) => b.n !== 0n).sort((a, b) => (abs(b.n) > abs(a.n) ? 1 : -1))[0], fixed = r.books.find((b) => b.before && b.before !== '0' && b.after === '0')
  const byBook = new Map(r.books.map((b) => [b.book, b])), played = r.outcome === 'both' || r.outcome === 'new action'
  const books: Line[] = played ? BOOKS.map((b) => { const x = byBook.get(b), before = x ? x.before : r.outcome === 'both' ? '0' : null, after = BigInt(x?.after ?? 0); return { label: label(b), old: before === null ? 'Cannot play this' : state(BigInt(before)), new: state(after), out: [before !== null && before !== '0', after !== 0n] } }) : []
  const size = (c: { before: string; after: string }) => abs(BigInt(c.after) - BigInt(c.before)), moved = r.changes.filter((c) => isMoney(c.what)).sort((a, b) => (size(b) > size(a) ? 1 : size(b) < size(a) ? -1 : 0))
  const lines = [...books, ...moved.slice(0, MOST).map((c) => ({ label: `${c.who === 'Pool' ? '' : c.who + "'s "}${what(c.who, c.what)}`, old: coins(BigInt(c.before)), new: coins(BigInt(c.after)), out: [false, false] as const }))].map((l) => ({ ...l, label: big(l.label) }))
  // The drawing shows what does not add up. If it all adds up, it shows whose money moved, largest first.
  const wrong = r.books.map((b) => ({ label: big(label(b.book)), n: BigInt(b.after), say: ['missing', 'too many'] })), other = moved.map((c) => ({ label: big(`${c.who === 'Pool' ? 'pool, ' : c.who + "'s "}${what(c.who, c.what)}`), n: BigInt(c.after) - BigInt(c.before), say: ['less', 'more'] }))
  const out = wrong.filter((g) => g.n !== 0n).sort((a, b) => (abs(b.n) > abs(a.n) ? 1 : -1))
  const gaps = played ? (out.length ? out : other).slice(0, BLOCKS).map((g) => ({ label: g.label, amount: `${amount(g.n)} ${g.say[g.n < 0n ? 0 : 1]}`, size: Math.min(1, abs(g.n).toString().length / 13) })) : []
  const say = (mood: Told['mood'], tilt: number, sentence: string, next: string): Told => ({ mood, tilt, sentence, next: [...refused, next].filter(Boolean).join(' '), lines, more: Math.max(0, moved.length - MOST), gaps })
  const top = moved.find((c) => c.who !== 'Pool') ?? moved[0], d = top ? BigInt(top.after) - BigInt(top.before) : 0n
  const change = top ? `${top.who === 'Pool' ? 'A pool' : top.who} ends with ${about(d)} ${unit(top.what)} ${d < 0n ? 'less' : 'more'}` : ''
  // The chain keeps a fee for an action it refuses. When it refused them all, nothing else can have changed somebody's wallet.
  const fee = d !== 0n && refused.length >= actions && moved.every((c) => c.what === 'coins')
  // Money that only sits somewhere else must never read as money lost: a loan that is refused leaves the coins in the stake.
  const turned = r.answers.find((a) => (a.before === 'ok') !== (a.after === 'ok')), spread = top !== undefined && top.who !== 'Pool' && moved.some((c) => c !== top && c.who === top.who && size(c) * ALSO >= size(top))
  const story = turned ? `${pair.newName} ${turned.after === 'ok' ? 'allows' : 'refuses'} step ${turned.step + 1}, which ${hidden ? 'the real one' : pair.oldName} ${turned.after === 'ok' ? 'refuses' : 'allowed'}.` : spread ? `${top.who} has the money in different places.` : fee ? `Every step was refused, and the fee for trying is ${about(d)} TAO ${d < 0n ? 'higher' : 'lower'}.` : null
  if (r.outcome === 'halts new') return say('stopped', -2.6, `${pair.newName} stops the whole chain on this list.`, hidden ? 'You found the mistake.' : 'Nobody should sign this one.')
  if (r.outcome === 'halts old') return say('changed', 0, `${pair.oldName} stops on this list. ${pair.newName} plays it.`, '')
  if (r.outcome === 'neither' || r.outcome === 'removed action') return say('changed', 0, `${r.outcome === 'neither' ? 'Neither release' : pair.newName} cannot play this list.`, `The chain says: ${r.why}.`)
  if (off) return say('off', tiltOf(off.n), `${big(about(off.n))} ${thing(off.book)} ${off.n < 0n ? 'went missing' : 'came from nowhere'}.`, hidden ? 'You found the mistake. On our network, a miner is paid for finding this.' : 'A signer should ask about this before approving it.')
  if (fixed) return say('level', 0, `${pair.newName} fixes the books.`, `${pair.oldName} was out by ${amount(BigInt(fixed.before!))} ${thing(fixed.book)}. Now it adds up exactly.`)
  if (r.outcome === 'new action') return say('level', 0, `The books balance on ${pair.newName}.`, `${pair.oldName} does not have one of these actions, so there is nothing to compare it with.`)
  if (story) return say('changed', 0, `The books balance. ${story}`, hidden ? 'You found the mistake.' : `The amounts that differ between ${pair.oldName} and ${pair.newName} are listed here.`)
  if (hidden) return top ? say('changed', 0, `The books balance, but ${change[0]!.toLowerCase() === 'a' && top.who === 'Pool' ? change[0]!.toLowerCase() + change.slice(1) : change} than on the real release.`, 'You found the mistake: the money went to the wrong place.') : say('level', 0, 'The books balance. This list misses the mistake.', 'Change an action or an amount and play it again.')
  return top ? say('changed', 0, `The books balance. ${change}.`, `That is what changes for this list between ${pair.oldName} and ${pair.newName}.`) : say('level', 0, 'The books balance, and everybody has the same money.', `${pair.oldName} and ${pair.newName} agree on this list.`)
}
