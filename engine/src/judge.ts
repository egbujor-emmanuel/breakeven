/** Did this list make the money stop adding up? */
import type { Chain, Spec } from './chain.ts'
import { ChainPanic } from './host.ts'
import { LIMITS, play, type List, type Told } from './list.ts'
import { gaps, holdings, differences, type Gap } from './rules.ts'
import { NETS } from './world.ts'

export interface Verdict {
  caught: boolean
  why: 'money' | 'stopped' | 'different' | null
  moved: string[]
  step: number | null
  gaps: { rule: string; net?: number; off: string }[]
  told: Told[]
  ms: number
  /** Loop turns it took. */
  work: number
}
/** What the same list does on the real code: who ends up with what, and how much work it took. */
export interface Real {
  held: Map<string, string>
  work: number
}
/** A broken copy may take this many times the work of the real code; past that it counts as a chain that never finishes. */
export const PATIENCE = 5
/** `real`: any difference from it is a bug that pays the wrong person.
 *  `spare`: how much rounding each rule may show before it counts. The current chain needs none. */
export function judge(world: Chain, list: List, spec: Spec = world.spec, real?: Real, spare = 0n): Verdict {
  const t = performance.now(),
    c = world.fork(spec),
    before = new Map(gaps(world, NETS).map((g) => [g.rule + g.net, g.off]))
  if (real) c.work.max = real.work * PATIENCE
  let found: Gap[] = [],
    step: number | null = null,
    told: Told[] = [],
    why: Verdict['why'] = null,
    moved: string[] = []
  try {
    told = play(c, list, (now, at) => {
      found = gaps(now, NETS)
        .map((g) => ({ ...g, off: g.off - before.get(g.rule + g.net)! }))
        .filter((g) => (g.off < 0n ? -g.off : g.off) > spare)
      if (found.length) {
        step = at
        why = 'money'
        return true
      }
    })
    if (!why && real) {
      moved = differences(real.held, holdings(c))
      if (moved.length) {
        why = 'different'
        step = list.length
      }
    }
  } catch (e) {
    if (!(e instanceof ChainPanic)) throw e
    why = 'stopped'
    step = told.length
  }
  return {
    caught: why !== null,
    why,
    step,
    moved,
    gaps: found.map((g) => ({ ...g, off: g.off.toString() })),
    told,
    ms: performance.now() - t,
    work: c.work.used,
  }
}
/** How far the books of a release drift when nobody does anything. Zero on every sound release; 507 lost a little each block. */
const drifts = new WeakMap<Chain, bigint>()
export function standing(world: Chain): bigint {
  const known = drifts.get(world)
  if (known !== undefined) return known
  const start = gaps(world, NETS).map((g) => g.off),
    c = world.fork()
  let most = 0n
  for (let i = 0; i < LIMITS.blocks + LIMITS.steps; i++) {
    c.block()
    gaps(c, NETS).forEach((g, n) => {
      const off = g.off - start[n]!,
        size = off < 0n ? -off : off
      if (size > most) most = size
    })
  }
  drifts.set(world, most)
  return most
}
/** The judgement miners are paid by. On a release whose books drift by themselves, only more than that drift counts; otherwise every list would look like a find. */
export function fair(world: Chain, list: List, spec: Spec = world.spec, real?: Real): Verdict {
  const v = judge(world, list, spec, real)
  if (v.why !== 'money') return v
  const spare = standing(world)
  return spare ? judge(world, list, spec, real, spare) : v
}
export function onReal(world: Chain, list: List): Real {
  const c = world.fork()
  play(c, list)
  return { work: c.work.used, held: holdings(c) }
}
