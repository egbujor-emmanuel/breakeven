/** Why the chain said no, in plain words. Covers everything an edit on the page can cause; anything else is quoted. */
import type { Step } from '../../engine/src/list.ts'
export interface Refused { step: number; why: string }
const LOW = 'the amount is too small for the chain', NO_KEY = (_: string, held: string) => `${held} runs no key on this network, so pick somebody else after “with”`
const SHORT = (who: string, held: string) => `${who} does not have that many coins ${who === held ? 'there' : `with ${held}`}`
const WORDS: Record<string, string | ((who: string, held: string) => string)> = {
  InsufficientStake: SHORT, NotEnoughStakeToWithdraw: SHORT, InsufficientStakeForLock: SHORT, NotEnoughBalanceToStake: (who) => `${who} does not have that much TAO`, Underflow: (who) => `${who} does not have that much TAO`,
  AmountTooLow: LOW, InvalidAmount: LOW, BelowMinNotional: 'the loan is smaller than the chain allows', LongInterestCapExceeded: 'the loan is larger than the chain allows', ShortInterestCapExceeded: 'the loan is larger than the chain allows',
  SubnetNotInEmission: 'there are no loans on that network', NoPosition: (who) => `${who} has no loan there to pay back`, HotKeyAccountNotExists: NO_KEY,
}
export function refusal(step: Step, { step: n, why }: Refused): string {
  const who = String(step[0]), hot = step.find((x) => typeof x === 'string' && /^@\w+_h\w$/.test(x)), held = hot ? String(hot).replace(/^@|_h\w$/g, '') : who, name = /(\w+)\W*$/.exec(why)?.[1] ?? why, say = WORDS[name]
  return `Step ${n + 1} was refused: ${say === undefined ? `the chain says “${name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()}”` : typeof say === 'string' ? say : say(who, held)}.`
}
