/** Seeded randomness and random lists. The generator knows only types and names, like an off-the-shelf bug-finding tool. */
import type { Spec } from './chain.ts'
import { LIMITS, OPEN_PALLETS, checkList, callOf, BadList, type Arg, type List, type Step } from './list.ts'

export type Rng = (n: number) => number
export function rng(seed: number): Rng {
  let a = seed | 0
  return (n) => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) % n
  }
}
export interface Action {
  name: string
  types: string[]
}
export function actions(spec: Spec, only: (name: string) => boolean = () => true): Action[] {
  const out: Action[] = []
  for (const p of OPEN_PALLETS)
    for (const m of Object.keys(spec.api.tx[p] ?? {})) {
      const name = `${p}.${m}`,
        types = (spec.api.tx[p] as any)[m].meta.args.map((a: any) => String(a.typeName))
      if (
        p !== 'proxy' &&
        !/sudo|force|setIs|Params|Identity|axon|prometheus|pow|^subtensorModule.register$|Commit|Reveal|commit|reveal|Symbol|remark|Evm|setDefault|toggle|disableLp/i.test(
          m,
        ) &&
        !types.some((t: string) => /Call|Order|H256|Signature/.test(t)) &&
        only(name)
      )
        out.push({ name, types })
    }
  return out
}
const pick = <T>(r: Rng, a: readonly T[]): T => a[r(a.length)]!
export const amount = (r: Rng): string => {
  const e = r(13)
  return String(BigInt(1 + r(9999)) * 10n ** BigInt(Math.max(0, e - 2)) + BigInt(r(7)))
}
export function value(r: Rng, type: string): Arg {
  if (/^Option/.test(type)) return r(2) ? null : value(r, type.replace(/^Option<(.*)>$/, '$1'))
  if (/Vec<\(u64/.test(type))
    return Array.from({ length: 1 + r(2) }, () => [
      String(2n ** BigInt(60 + r(4)) - 1n),
      '@' + pick(r, LIMITS.people) + '_hk',
    ])
  if (/Vec|BTreeSet/.test(type)) return /NetUid|u16/.test(type) ? [r(4)] : []
  if (/Account/.test(type)) return '@' + pick(r, LIMITS.people) + (r(4) ? '_hk' : '')
  if (/NetUid/.test(type)) return r(10) ? 2 + r(2) : r(5)
  if (/MechId|Tempo|u8|PerU16|u16|Percent/.test(type)) return r(2) ? r(20) : r(100)
  if (/bool/.test(type)) return r(2) === 1
  if (/BlockNumber|CrowdloanId|LeaseId|PositionId|TickIndex|u32/.test(type)) return r(3) ? r(3) : 40 + r(60)
  return amount(r)
}
export function step(r: Rng, spec: Spec, menu: readonly Action[]): Step {
  for (let i = 0; i < 40; i++) {
    const a = pick(r, menu),
      who = pick(r, LIMITS.people)
    const own = r(3) > 0
    const s = [
      who,
      a.name,
      ...a.types.map((t, k) => (own && k === a.types.findIndex((x) => /Account/.test(x)) ? `@${who}_hk` : value(r, t))),
    ] as unknown as Step
    try {
      checkList(spec, [s])
      callOf(spec, s)
      return s
    } catch (e) {
      if (!(e instanceof BadList)) throw e
    }
  }
  return ['wait', 1]
}
export function randomList(r: Rng, spec: Spec, menu: readonly Action[], len = 8): List {
  const out: Step[] = []
  for (let i = 1 + r(len); i > 0; i--) {
    out.push(step(r, spec, menu))
    if (!r(3)) out.push(['wait', 1 + r(8)])
  }
  out.push(['wait', 7])
  return out
}
export function mutate(r: Rng, spec: Spec, menu: readonly Action[], l: List, other: List): List {
  const a = l.map((s) => [...s] as unknown as Step),
    at = r(a.length)
  switch (r(5)) {
    case 0:
      a.splice(at, 0, step(r, spec, menu))
      break
    case 1:
      if (a.length > 1) a.splice(at, 1)
      break
    case 2: {
      const s = a[at]!
      if (s[0] === 'wait') a[at] = ['wait', 1 + r(12)]
      else {
        const i = 2 + r(Math.max(1, s.length - 2)),
          v = s[i]
        if (typeof v === 'string' && !v.startsWith('@')) (s as any)[i] = amount(r)
        else a[at] = step(r, spec, menu)
      }
      break
    }
    case 3:
      a.splice(at, 0, ...other.slice(0, 1 + r(other.length)))
      break
    default:
      a.push(step(r, spec, menu), ['wait', 7])
  }
  try {
    checkList(spec, a)
    for (const s of a) if (s[0] !== 'wait') callOf(spec, s)
    return a
  } catch (e) {
    if (e instanceof BadList) return l
    throw e
  }
}
