/** A list in plain words. 1 coin = 1,000,000,000 of the chain's smallest units. */
import type { Spec } from './chain.ts'
import type { Arg, List, Step } from './list.ts'

const UNIT = 1_000_000_000n
/** 87500n -> "0.0000875". Exact: no rounding, no floating point. */
export function coins(n: bigint): string {
  const a = n < 0n ? -n : n, part = (a % UNIT).toString().padStart(9, '0').replace(/0+$/, '')
  return (n < 0n ? '-' : '') + (a / UNIT).toString().replace(/\B(?=(\d{3})+$)/g, ',') + (part && '.' + part)
}
/** Very small amounts read better as a count of the smallest unit. */
export const exact = (n: bigint): string => (n > -10_000n && n < 10_000n ? `${n < 0n ? -n : n} of the smallest units` : coins(n < 0n ? -n : n))
const who = (a: Arg | undefined): string => String(a).replace(/^@/, '').replace(/_h[a-z0-9]$/, '')
const amt = (a: Arg | undefined): string => (a === null ? 'everything' : coins(BigInt(String(a)))), sub = (a: Arg | undefined): string => (Number(a) === 0 ? 'the root network' : `subnet ${a}`)
/** Written for the actions people use most; the rest fall back to the chain's own names. */
const SAY: Record<string, (a: Arg[]) => string> = {
  'subtensorModule.addStake': ([h, n, x]) => `stakes ${amt(x)} TAO on ${sub(n)} with ${who(h)}`,
  'subtensorModule.removeStake': ([h, n, x]) => `takes ${amt(x)} back out of ${sub(n)} from ${who(h)}`,
  'subtensorModule.removeStakeFullLimit': ([h, n]) => `takes everything out of ${sub(n)} from ${who(h)}`,
  'subtensorModule.swapStakeLimit': ([h, a, b, x]) => `moves ${amt(x)} from ${sub(a)} to ${sub(b)}, staying with ${who(h)}`,
  'subtensorModule.transferStake': ([to, h, a, b, x]) => `gives ${who(to)} ${amt(x)} of stake with ${who(h)}, from ${sub(a)} to ${sub(b)}`,
  'subtensorModule.lockStake': ([h, n, x]) => `locks ${amt(x)} on ${sub(n)} with ${who(h)}`,
  'subtensorModule.moveLock': ([h, n]) => `moves the lock on ${sub(n)} to ${who(h)}`,
  'subtensorModule.unstakeAll': ([h]) => `takes everything out from ${who(h)}, on every subnet`,
  'subtensorModule.registerNetwork': () => 'opens a new subnet',
  'subtensorModule.startCall': ([n]) => `switches on ${sub(n)}`,
  'subtensorModule.burnedRegister': ([n]) => `joins ${sub(n)}`,
  'subtensorModule.claimRoot': ([n]) => `claims rewards from subnets ${[n].flat().join(', ')}`,
  'lending.openShort': ([n, c, x]) => `borrows ${amt(x)} of ${sub(n)}'s coins to sell, putting down ${amt(c)} TAO`,
  'lending.openShortWithRootStake': ([n, c, x]) => `borrows ${amt(x)} of ${sub(n)}'s coins to sell, putting down ${amt(c)} of root stake`,
  'lending.closeShort': ([n]) => `closes the loan on ${sub(n)}`,
  'lending.closeLong': ([n]) => `closes the long on ${sub(n)}`,
  'balances.transferKeepAlive': ([to, x]) => `sends ${who(to)} ${amt(x)} TAO`,
}
export function sayStep(s: Step, spec?: Spec): string {
  if (s[0] === 'wait') return `wait ${s[1]} block${s[1] === 1 ? '' : 's'}`
  const [name, action, ...args] = s as readonly [string, string, ...Arg[]], [p, c] = action.split('.') as [string, string]
  const known = SAY[action]; if (known) return `${who(name)} ${known(args)}`
  const names: string[] = (spec?.api.tx[p] as any)?.[c]?.meta.args.map((a: any) => String(a.name)) ?? []
  return `${who(name)}: ${c.replace(/([A-Z])/g, ' $1').toLowerCase()} (${args.map((a, i) => (names[i] ? names[i] + ' ' : '') + (typeof a === 'string' ? a.replace(/^@/, '') : JSON.stringify(a))).join(', ')})`
}
export const say = (l: List, spec?: Spec): string[] => l.map((s) => sayStep(s, spec))
