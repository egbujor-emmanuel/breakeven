/** Hides bugs in copies of the chain's real code, and tracks which hiding places a list walks over. */
import { Chain, type Spec } from './chain.ts'
import { findSites, plant, withDifferences, withFootprints, withLoopLimit, type Site } from './wasm.ts'
import { play, type List } from './list.ts'
import { ChainPanic, type Bytes } from './host.ts'
import { NOTES } from './runtime.ts'
import { gaps } from './rules.ts'
import { NETS } from './world.ts'

const MONEY = /pallet_subtensor|pallet_alpha_assets|pallet_subtensor_swap|share_pool|pallet_lending/
const NOT_MONEY =
  /migrat|rpc_info|weights::|benchmark|try_state|TryState|fmt|Debug|codec|TypeInfo|genesis|metadata|reveal_commits|dispatch_info|DispatchInfo/
export const moneySites = (wasm: Bytes): Site[] => findSites(wasm, (n) => MONEY.test(n) && !NOT_MONEY.test(n))

export class Hideout {
  readonly sites: Site[]
  private wasm: Bytes
  private spec: Spec
  private tracked: Spec
  private base: number
  private heap: number
  private compared?: Spec
  constructor(spec: Spec, wasm: Bytes) {
    this.spec = spec
    this.wasm = wasm
    this.sites = moneySites(wasm)
    this.heap = spec.runtime.heapBase()
    this.base = this.heap + NOTES
    this.tracked = this.copy(withFootprints(wasm, this.sites, this.base))
    this.tracked.runtime.reserved = NOTES + this.sites.length
  }
  /** Every copy gets the loop limit last. Without it, one hidden mistake that sends the chain in circles would hold up a whole round. */
  private copy(changed: Bytes): Spec {
    return this.spec.withCode(withLoopLimit(changed, this.heap))
  }
  planted(id: number): Spec {
    return this.copy(plant(this.wasm, this.sites[id]!))
  }
  /** Hiding places where a bug would change at least one number during this list. No other bug can be caught by it. */
  felt(world: Chain, list: List): Set<number> {
    return this.walk(world.fork(this.differing()), list).seen
  }
  private differing(): Spec {
    if (!this.compared) {
      this.compared = this.copy(withDifferences(this.wasm, this.sites, this.base))
      this.compared.runtime.reserved = NOTES + this.sites.length
    }
    return this.compared
  }
  /** One of each kind of copy, for the tests. */
  copies(): Spec[] {
    return [this.tracked, this.differing()]
  }
  /** Which hiding places this list walks over in the real code. */
  footprints(world: Chain, list: List): { seen: Set<number>; answers: string[]; off: string[] } {
    const c = world.fork(this.tracked),
      { seen, answers } = this.walk(c, list)
    // The same walk also tells us whether the real code's own books still add up.
    const start = gaps(world, NETS),
      off = answers[0]?.startsWith('stopped')
        ? []
        : gaps(c, NETS).flatMap((g, i) =>
            g.off === start[i]!.off ? [] : [`${g.rule}${g.net ?? ''} ${g.off - start[i]!.off}`],
          )
    return { seen, answers, off }
  }
  private walk(c: Chain, list: List): { seen: Set<number>; answers: string[] } {
    const seen = new Set<number>()
    c.onClose = (s) => {
      const m = s.peek(this.base, this.sites.length)
      if (m) for (let i = 0; i < m.length; i++) if (m[i]) seen.add(i)
    }
    try {
      return { seen, answers: play(c, list).map((t) => t.answer) }
    } catch (e) {
      if (!(e instanceof ChainPanic)) throw e
      return { seen, answers: ['stopped: ' + e.message.slice(0, 200)] }
    }
  }
}
