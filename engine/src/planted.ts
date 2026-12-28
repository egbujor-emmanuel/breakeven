/** Hides bugs in copies of the chain's real code, and tracks which hiding places a list walks over. */
import { Chain, type Spec } from './chain.ts'
import { findSites, plant, withFootprints, type Site } from './wasm.ts'
import { play, type List } from './list.ts'
import { ChainPanic, type Bytes } from './host.ts'
import { NOTES } from './runtime.ts'
import { gaps } from './rules.ts'
import { NETS } from './world.ts'

const MONEY = /pallet_subtensor|pallet_alpha_assets|pallet_subtensor_swap|share_pool|pallet_lending/
const NOT_MONEY = /migrat|rpc_info|weights::|benchmark|try_state|TryState|fmt|Debug|codec|TypeInfo|genesis|metadata|reveal_commits|dispatch_info|DispatchInfo/
export const moneySites = (wasm: Bytes): Site[] => findSites(wasm, (n) => MONEY.test(n) && !NOT_MONEY.test(n))

export class Hideout {
  readonly sites: Site[]
  private wasm: Bytes
  private spec: Spec
  private tracked: Spec
  private base: number
  constructor(spec: Spec, wasm: Bytes) {
    this.spec = spec; this.wasm = wasm; this.sites = moneySites(wasm)
    this.base = spec.runtime.heapBase() + NOTES
    this.tracked = spec.withCode(withFootprints(wasm, this.sites, this.base))
    this.tracked.runtime.reserved = NOTES + this.sites.length
  }
  planted(id: number): Spec { return this.spec.withCode(plant(this.wasm, this.sites[id]!)) }
  /** Which hiding places this list walks over in the real code. */
  footprints(world: Chain, list: List): { seen: Set<number>; answers: string[]; off: string[] } {
    const c = world.fork(this.tracked), seen = new Set<number>()
    c.onClose = (s) => { const m = s.peek(this.base, this.sites.length); if (m) for (let i = 0; i < m.length; i++) if (m[i]) seen.add(i) }
    let answers: string[] = []
    try { answers = play(c, list).map((t) => t.answer) } catch (e) { if (!(e instanceof ChainPanic)) throw e; answers = ['stopped: ' + e.message.slice(0, 200)] }
    // The same walk also tells us whether the real code's own books still add up.
    const start = gaps(world, NETS), off = answers[0]?.startsWith('stopped') ? [] : gaps(c, NETS).flatMap((g, i) => (g.off === start[i]!.off ? [] : [`${g.rule}${g.net ?? ''} ${g.off - start[i]!.off}`]))
    return { seen, answers, off }
  }
}
