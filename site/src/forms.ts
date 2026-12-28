/** The actions a visitor can edit in place. Everything else in a list still plays; it is shown as a sentence. */
import type { Arg, List, Step } from '../../engine/src/list.ts'
export type Field = 'amount' | 'net' | 'person' | 'hotkey'
export type Part = string | readonly [arg: number, as: Field]
export interface Form { label: string; parts: readonly Part[]; start: readonly Arg[] }
export const PEOPLE = ['Alice', 'Bob', 'Charlie', 'Dave', 'Eve', 'Ferdie'] as const
const T = 1_000_000_000
export const FORMS: Readonly<Record<string, Form>> = {
  'subtensorModule.addStake': { label: 'stake TAO', parts: ['stakes', [2, 'amount'], 'TAO on', [1, 'net'], 'with', [0, 'hotkey']], start: ['@Dave_hk', 2, 50 * T] },
  'subtensorModule.removeStake': { label: 'take stake out', parts: ['takes', [2, 'amount'], 'coins out of', [1, 'net'], 'from', [0, 'hotkey']], start: ['@Dave_hk', 2, 20 * T] },
  'subtensorModule.lockStake': { label: 'lock stake', parts: ['locks', [2, 'amount'], 'coins on', [1, 'net'], 'with', [0, 'hotkey']], start: ['@Dave_hk', 2, 9 * T] },
  'subtensorModule.transferStake': { label: 'give stake to somebody', parts: ['gives', [0, 'person'], [4, 'amount'], 'coins held with', [1, 'hotkey'], 'from', [2, 'net'], 'to', [3, 'net']], start: ['@Ferdie', '@Dave_hk', 2, 3, 5 * T] },
  'subtensorModule.unstakeAll': { label: 'take everything out', parts: ['takes everything out from', [0, 'hotkey']], start: ['@Dave_hk'] },
  'lending.openLong': { label: 'borrow TAO', parts: ['borrows', [1, 'amount'], 'TAO on', [0, 'net'], 'and puts down', [2, 'amount'], 'coins held with', [3, 'hotkey']], start: [2, 12 * T, 30 * T, '@Dave_hk'] },
  'lending.closeLong': { label: 'pay back borrowed TAO', parts: ['pays back the TAO borrowed on', [0, 'net']], start: [2] },
  'lending.openShort': { label: 'borrow coins and sell them', parts: ['borrows and sells', [1, 'amount'], 'coins of', [0, 'net'], 'and puts down', [2, 'amount'], 'TAO'], start: [2, 0.3 * T, 200 * T, 0] },
  'lending.closeShort': { label: 'pay back borrowed coins', parts: ['pays back the coins borrowed on', [0, 'net']], start: [2, 900 * T] },
  'balances.transferKeepAlive': { label: 'send TAO', parts: ['sends', [0, 'person'], [1, 'amount'], 'TAO'], start: ['@Eve', 10 * T] },
}
export const formOf = (s: Step): Form | undefined => (s[0] !== 'wait' && (PEOPLE as readonly string[]).includes(s[0]) ? FORMS[String(s[1])] : undefined)
export const newStep = (action: string): Step => (action === 'wait' ? ['wait', 7] : ['Dave', action, ...FORMS[action]!.start])
/** "12.5" -> 12500000000, or null if it is not an amount the chain can hold. */
export function toUnits(text: string): number | string | null {
  const m = /^(\d{1,9})(?:\.(\d{0,9}))?$/.exec(text.replace(/,/g, '').trim()); if (!m) return null
  const n = BigInt(m[1]!) * 1_000_000_000n + BigInt((m[2] ?? '').padEnd(9, '0')); return n <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(n) : String(n)
}
/** Changing who does a step changes the same person in the steps after it, and the coins they hold under their own name. */
export function newPerson(list: List, at: number, to: string): List {
  const from = String(list[at]![0]), own = `@${from}_hk`
  return list.map((s, i) => (i < at || s[0] !== from ? s : s.map((x, j) => (j === 0 ? to : x === own ? `@${to}_hk` : x)) as unknown as Step))
}
