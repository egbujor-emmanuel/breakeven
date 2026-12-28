/** The money rules. Every number is read from the chain's own state; any result other than zero is money that does not add up. */
import type { Chain } from './chain.ts'
import type { Bytes } from './host.ts'

const le = (b: Bytes, at = 0, n = b.length): bigint => {
  let r = 0n
  for (let i = at + n - 1; i >= at; i--) r = (r << 8n) | BigInt(b[i]!)
  return r
}
const u16Tail = (k: string): number => k.charCodeAt(k.length - 2) | (k.charCodeAt(k.length - 1) << 8)
const u16Head = (k: string): number => k.charCodeAt(0) | (k.charCodeAt(1) << 8)
const num = (c: Chain, s: string, i: string, ...a: unknown[]): bigint =>
  c.has(s, i) ? BigInt(String(c.read(s, i, ...a))) : 0n

export interface Gap {
  rule: 'coins' | 'stake' | 'subnet'
  net?: number
  off: bigint
}

/** Wallet coins must equal the coins the chain says exist. */
export function coinGap(c: Chain): bigint {
  let held = 0n
  for (const [, v] of c.table('system', 'account')) held += le(v, 16, 8) + le(v, 24, 8)
  return held - num(c, 'balances', 'totalIssuance')
}
/** TAO sitting in pools must equal the chain's total stake counter. */
export function stakeGap(c: Chain): bigint {
  let pools = 0n
  for (const [, v] of c.table('subtensorModule', 'subnetTAO')) pools += le(v)
  return pools - num(c, 'subtensorModule', 'totalStake')
}
const WAITING = [
  'pendingServerEmission',
  'pendingValidatorEmission',
  'pendingRootAlphaDivs',
  'pendingOwnerCut',
  'pendingGammaEmission',
  'subnetProtocolAlpha',
]
/** The team's own formula (their PR #3490): a subnet's issued coins equal every live claim plus what was burned. */
export function subnetGap(c: Chain, net: number): bigint {
  let claims = num(c, 'alphaAssets', 'alphaBurned', net)
  for (const [k, v] of c.table('subtensorModule', 'totalHotkeyAlpha')) if (u16Tail(k) === net) claims += le(v)
  for (const i of WAITING) claims += num(c, 'subtensorModule', i, net)
  for (const [k, v] of c.table('subtensorModule', 'pendingBasketDeposits')) if (u16Tail(k) === net) claims += le(v)
  for (const [k, v] of c.table('subtensorModule', 'unconvertedGammaEmission')) if (u16Head(k) === net) claims += le(v)
  // An open long holds the holder's collateral and the coins it lifted out of the pool: [liftedTao, liftedAlpha, collateral, ...]
  for (const book of ['longPositions', 'buyLongPositions'])
    for (const [k, v] of c.table('lending', book)) if (u16Head(k) === net) claims += le(v, 8, 8) + le(v, 16, 8)
  return claims - num(c, 'subtensorModule', 'subnetAlphaOut', net)
}
export function gaps(c: Chain, nets: readonly number[]): Gap[] {
  return [
    { rule: 'coins', off: coinGap(c) },
    { rule: 'stake', off: stakeGap(c) },
    ...nets.map((net) => ({ rule: 'subnet' as const, net, off: subnetGap(c, net) })),
  ]
}

const MONEY_TABLES: readonly [string, string][] = [
  ['system', 'account'],
  ['subtensorModule', 'totalHotkeyAlpha'],
  ['subtensorModule', 'alphaV2'],
  ['subtensorModule', 'subnetTAO'],
  ['subtensorModule', 'subnetAlphaIn'],
  ['subtensorModule', 'subnetAlphaOut'],
  ['subtensorModule', 'subnetProtocolAlpha'],
  ['subtensorModule', 'totalHotkeySharesV2'],
  ['subtensorModule', 'gammaDeposits'],
  ['lending', 'positions'],
  ['lending', 'longPositions'],
  ['lending', 'buyLongPositions'],
]
/** Everyone's money, as one comparable snapshot. */
export function holdings(c: Chain): Map<string, string> {
  const out = new Map<string, string>()
  for (const [s, i] of MONEY_TABLES)
    for (const [k, v] of c.table(s, i))
      out.set(`${s}.${i}|${k}`, String.fromCharCode(...(i === 'account' ? v.subarray(16, 48) : v)))
  return out
}
/** Tables where two runs disagree. */
export function differences(a: Map<string, string>, b: Map<string, string>): string[] {
  const out = new Set<string>()
  for (const [k, v] of a) if (b.get(k) !== v) out.add(k.slice(0, k.indexOf('|')))
  for (const k of b.keys()) if (!a.has(k)) out.add(k.slice(0, k.indexOf('|')))
  return [...out]
}
