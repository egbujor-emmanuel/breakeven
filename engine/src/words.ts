/** A list in plain words. 1 coin = 1,000,000,000 of the chain's smallest units. */
import type { Spec } from './chain.ts'
import type { Arg, List, Step } from './list.ts'

const UNIT = 1_000_000_000n
/** 87500n -> "0.0000875". Exact: no rounding, no floating point. */
export function coins(n: bigint): string {
  const a = n < 0n ? -n : n,
    part = (a % UNIT).toString().padStart(9, '0').replace(/0+$/, '')
  return (n < 0n ? '-' : '') + (a / UNIT).toString().replace(/\B(?=(\d{3})+$)/g, ',') + (part && '.' + part)
}
/** Very small amounts read better as a count of the smallest unit. */
export const exact = (n: bigint): string =>
  n > -10_000n && n < 10_000n ? `${n < 0n ? -n : n} of the smallest units` : coins(n < 0n ? -n : n)
const who = (a: Arg | undefined): string =>
  String(a)
    .replace(/^@/, '')
    .replace(/_h[a-z0-9]$/, '')
/** A key by its full name, where two keys of one person would otherwise read the same. */
const key = (a: Arg | undefined): string => String(a).replace(/^@/, '')
const amt = (a: Arg | undefined): string => (a === null ? 'everything' : coins(BigInt(String(a)))),
  sub = (a: Arg | undefined): string => (Number(a) === 0 ? 'the root network' : `subnet ${a}`)
/** Written for the actions people use most; the rest fall back to the chain's own names. */
const SAY: Record<string, (a: Arg[]) => string> = {
  'subtensorModule.addStake': ([h, n, x]) => `stakes ${amt(x)} TAO on ${sub(n)} with ${who(h)}`,
  'subtensorModule.removeStake': ([h, n, x]) => `takes ${amt(x)} back out of ${sub(n)} from ${who(h)}`,
  'subtensorModule.removeStakeFullLimit': ([h, n]) => `takes everything out of ${sub(n)} from ${who(h)}`,
  'subtensorModule.swapStakeLimit': ([h, a, b, x]) =>
    `moves ${amt(x)} from ${sub(a)} to ${sub(b)}, staying with ${who(h)}`,
  'subtensorModule.transferStake': ([to, h, a, b, x]) =>
    `gives ${who(to)} ${amt(x)} of stake with ${who(h)}, from ${sub(a)} to ${sub(b)}`,
  'subtensorModule.lockStake': ([h, n, x]) => `locks ${amt(x)} on ${sub(n)} with ${who(h)}`,
  'subtensorModule.moveLock': ([h, n]) => `moves the lock on ${sub(n)} to ${who(h)}`,
  'subtensorModule.unstakeAll': ([h]) => `takes everything out from ${who(h)}, on every subnet`,
  'subtensorModule.unstakeAllAlpha': ([h]) => `moves everything with ${who(h)} from every subnet to the root network`,
  'subtensorModule.addStakeLimit': ([h, n, x, p]) =>
    `stakes up to ${amt(x)} TAO on ${sub(n)} with ${who(h)}, at a price of ${amt(p)} or less`,
  'subtensorModule.removeStakeLimit': ([h, n, x, p]) =>
    `takes up to ${amt(x)} back out of ${sub(n)} from ${who(h)}, at a price of ${amt(p)} or more`,
  'subtensorModule.swapStake': ([h, a, b, x]) => `moves ${amt(x)} from ${sub(a)} to ${sub(b)}, staying with ${who(h)}`,
  'subtensorModule.moveStake': ([g, h, a, b, x]) =>
    `moves ${amt(x)} from ${who(g)} on ${sub(a)} to ${who(h)} on ${sub(b)}`,
  'subtensorModule.setWeights': ([n]) => `votes on ${sub(n)}`,
  'subtensorModule.rootRegister': ([h]) => `joins the root network as ${who(h)}`,
  'subtensorModule.registerNetwork': () => 'opens a new subnet',
  'subtensorModule.startCall': ([n]) => `switches on ${sub(n)}`,
  'subtensorModule.burnedRegister': ([n]) => `joins ${sub(n)}`,
  'subtensorModule.claimRoot': ([n]) => `claims rewards from subnets ${[n].flat().join(', ')}`,
  'subtensorModule.addStakeBurn': ([h, n, x]) =>
    `buys ${sub(n)}'s coins with ${amt(x)} TAO and burns them, with ${who(h)}`,
  'subtensorModule.addStakeAndLock': ([h, n, x]) => `stakes ${amt(x)} TAO on ${sub(n)} with ${who(h)} and locks it`,
  'subtensorModule.burnAlpha': ([h, x, n]) => `burns ${amt(x)} of ${sub(n)}'s coins staked with ${who(h)}`,
  'subtensorModule.recycleAlpha': ([h, x, n]) => `recycles ${amt(x)} of ${sub(n)}'s coins staked with ${who(h)}`,
  'subtensorModule.swapHotkey': ([a, b, n]) =>
    `swaps the key ${key(a)} for ${key(b)} on ${n === null || n === undefined ? 'every subnet' : sub(n)}`,
  'subtensorModule.swapHotkeyV2': ([a, b, n, keep]) =>
    `swaps the key ${key(a)} for ${key(b)} on ${n === null ? 'every subnet' : sub(n)}${keep ? ', leaving the stake where it is' : ''}`,
  'subtensorModule.setColdkeyAutoStakeHotkey': ([n, h]) =>
    `sends future rewards from ${sub(n)} to stake with ${who(h)}`,
  'subtensorModule.stakeIntoBasket': ([h, x]) => `puts ${amt(x)} TAO into ${who(h)}'s basket`,
  'subtensorModule.transferStakeAndHotkey': ([to, g, h, a, b, x]) =>
    `gives ${who(to)} ${amt(x)} of stake, from ${who(g)} on ${sub(a)} to ${who(h)} on ${sub(b)}`,
  'subtensorModule.addCollateral': ([n, h, x]) => `locks ${amt(x)} more collateral on ${sub(n)} for ${who(h)}`,
  'crowdloan.contribute': ([n, x]) => `puts ${amt(x)} TAO into crowdloan ${n}`,
  // The chain's order is coins borrowed first, then what is put down.
  'lending.openShort': ([n, x, c]) => `borrows ${amt(x)} of ${sub(n)}'s coins to sell, putting down ${amt(c)} TAO`,
  'lending.openShortWithRootStake': ([n, x, c]) =>
    `borrows ${amt(x)} of ${sub(n)}'s coins to sell, putting down ${amt(c)} of root stake`,
  'lending.openLong': ([n, x, c]) => `borrows ${amt(x)} TAO on ${sub(n)}, putting down ${amt(c)} of its coins`,
  'lending.openBuyLong': ([n, x, c]) =>
    `borrows ${amt(x)} TAO to buy ${sub(n)}'s coins, putting down ${amt(c)} of them`,
  'lending.closeBuyLongV2': ([n]) => `sells up and pays back the loan on ${sub(n)}`,
  'lending.closeShort': ([n]) => `pays back the coins borrowed on ${sub(n)}`,
  'lending.closeLong': ([n]) => `pays back the TAO borrowed on ${sub(n)}`,
  'lending.closeBuyLong': ([n]) => `sells up and pays back the loan on ${sub(n)}`,
  'balances.transferAllowDeath': ([to, x]) => `sends ${who(to)} ${amt(x)} TAO`,
  'balances.transferAll': ([to]) => `sends ${who(to)} everything`,
  'balances.transferKeepAlive': ([to, x]) => `sends ${who(to)} ${amt(x)} TAO`,
}
export function sayStep(s: Step, spec?: Spec): string {
  if (s[0] === 'wait') return `wait ${s[1]} block${s[1] === 1 ? '' : 's'}`
  const [name, called, ...args] = s as readonly [string, Arg, ...Arg[]],
    action = typeof called === 'string' ? called : JSON.stringify(called),
    [p = '', c = action] = action.split('.')
  if (Object.hasOwn(SAY, action))
    try {
      return `${who(name)} ${SAY[action]!(args)}`
    } catch {
      // Values that do not fit the sentence are shown as they are. A stranger's list must never stop the page.
    }
  const names: string[] = (spec?.api.tx[p] as any)?.[c]?.meta.args.map((a: any) => String(a.name)) ?? []
  return `${who(name)}: ${c.replace(/([A-Z])/g, ' $1').toLowerCase()} (${args.map((a, i) => (names[i] ? names[i] + ' ' : '') + (typeof a === 'string' ? a.replace(/^@/, '') : JSON.stringify(a))).join(', ')})`
}
export const say = (l: List, spec?: Spec): string[] => l.map((s) => sayStep(s, spec))

/** Clocks and counters the chain keeps beside a loan. They are nobody's money. */
const NOTES = /, (openedAt|chargeBy|interestBase|liftedAlpha)$|^short on subnet \d+, liftedTao$/
export const isMoney = (what: string): boolean => !NOTES.test(what)
const LOAN: Record<string, string> = {
  'short collateral': 'TAO held in a loan',
  'short q': 'coins borrowed',
  'short proceeds': 'TAO from selling borrowed coins',
  'long collateral': 'coins held in a loan',
  'long liftedTao': 'TAO borrowed',
}
/** The names release.ts gives to what somebody holds, in plain words. */
export function purseName(what: string): string {
  const loan = /^(?:bought )?(short|long) (on subnet \d+), (\w+)$/.exec(what)
  if (loan) return `${LOAN[`${loan[1]} ${loan[3]}`] ?? loan[3]} ${loan[2]}`
  return what === 'coins' ? 'TAO in the wallet' : what.replace(/ with (.*)_h[a-z0-9]$/, ' with $1')
}
