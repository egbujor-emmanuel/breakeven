/** Plays strangers' lists. Started by the validator as its own locked-down process: reads the code it runs, writes nothing, starts nothing, and never sees a key.
 *  One question a line comes in, one answer a line goes out. It knows nothing about miners or pay; the referee does that. */
import fs from 'node:fs'
import { createInterface } from 'node:readline'
import { Runtime } from '../../engine/src/runtime.ts'
import { Spec, type Chain } from '../../engine/src/chain.ts'
import { makeWorld } from '../../engine/src/world.ts'
import { Hideout } from '../../engine/src/planted.ts'
import { judge, onReal } from '../../engine/src/judge.ts'
import { callOf, checkList, lengthOf, type List } from '../../engine/src/list.ts'
import { compare } from '../../engine/src/release.ts'
import { verdict, type Verdict } from '../../engine/src/report.ts'
import { BUDGET } from './entry.ts'
import { search } from './search.ts'

/** What a list does on the real code, in plain JSON, so any player can pick up where another left off. */
export type Truth = { work: number; held: [string, string][] }
/** `felt`: the hiding places where a mistake would change at least one number during this list. */
export type Look = { bad: string } | { alarm: string } | { list: List; felt: number[] }
export interface Questions {
  /** Load the live code. */
  open: { ask: { code: string }; answer: { places: number } }
  /** One miner's whole entry: is each list allowed, does it break the real code, where does it reach? */
  entry: { ask: { lists: unknown[] }; answer: Look[] }
  felt: { ask: { list: List }; answer: number[] }
  /** Does this list notice the mistake hidden at this place? */
  catch: { ask: { place: number; list: List; truth: Truth | null }; answer: { caught: boolean; truth: Truth } }
  name: { ask: { place: number }; answer: { where: string; bug: string } }
  level: { ask: { old: string; new: string; list: List }; answer: Verdict }
  /** A miner looks for new lists. It plays the public collection, which strangers wrote, so it happens here too. */
  search: {
    ask: { known: List[]; seeds: List[]; about: string | null; seed: number; seconds: number }
    answer: { send: List[]; jackpot: List[]; said: string[] }
  }
}
export type Do = keyof Questions
const load = async (f: string) => {
  const wasm = new Uint8Array(fs.readFileSync(f))
  return { wasm, spec: await Spec.load(Runtime.limited(wasm)) }
}

class Player {
  private spec!: Spec
  private world!: Chain
  private hide!: Hideout
  private broken: { place: number; spec: Spec } | null = null
  private pair: { key: string; old: Spec; next: Spec; world: Chain } | null = null
  async open({ code }: { code: string }) {
    const { wasm, spec } = await load(code)
    this.spec = spec
    this.world = makeWorld(spec, true)
    this.hide = new Hideout(spec, wasm)
    return { places: this.hide.sites.length }
  }
  entry({ lists }: { lists: unknown[] }): Look[] {
    let left = BUDGET
    return lists.map((raw) => {
      let list: List
      try {
        list = checkList(this.spec, raw)
        for (const s of list) if (s[0] !== 'wait') callOf(this.spec, s)
        if (lengthOf(list) > left) throw new Error(`the entry is longer than ${BUDGET} blocks`)
        left -= lengthOf(list)
      } catch (x: any) {
        return { bad: String(x.message).slice(0, 200) }
      }
      const real = judge(this.world, list, this.spec)
      if (real.caught) {
        left += lengthOf(list)
        return { alarm: real.why! }
      }
      return { list, felt: this.felt({ list }) }
    })
  }
  /** A list from an older release may use an action that no longer exists. It then reaches nothing. */
  felt({ list }: { list: List }): number[] {
    return this.plays(list) ? [...this.hide.felt(this.world, list)] : []
  }
  private plays(list: List): boolean {
    try {
      for (const s of checkList(this.spec, list)) if (s[0] !== 'wait') callOf(this.spec, s)
      return true
    } catch {
      return false
    }
  }
  catch({ place, list, truth }: Questions['catch']['ask']): Questions['catch']['answer'] {
    if (this.broken?.place !== place) this.broken = { place, spec: this.hide.planted(place) }
    const real = truth ? { work: truth.work, held: new Map(truth.held) } : onReal(this.world, list)
    return {
      caught: judge(this.world, list, this.broken.spec, real).caught,
      truth: truth ?? { work: real.work, held: [...real.held] },
    }
  }
  search({ known, seeds, about, seed, seconds }: Questions['search']['ask']): Questions['search']['answer'] {
    const said: string[] = []
    return {
      ...search({
        spec: this.spec,
        world: this.world,
        hide: this.hide,
        known: known.filter((l) => this.plays(l)),
        seeds,
        menu: about ? new RegExp(about) : undefined,
        seed,
        seconds,
        say: (t) => said.push(t),
      }),
      said,
    }
  }
  name({ place }: { place: number }) {
    const s = this.hide.sites[place]!
    return { where: s.name, bug: s.kind }
  }
  async level({ old, new: next, list }: Questions['level']['ask']): Promise<Verdict> {
    const key = `${old}\n${next}`
    if (this.pair?.key !== key) {
      const a = await load(old),
        b = await load(next)
      this.pair = { key, old: a.spec, next: b.spec, world: makeWorld(a.spec, true) }
    }
    return verdict([compare(this.pair.world, this.pair.old, this.pair.next, list)])
  }
}
if (import.meta.main) {
  const player = new Player()
  for await (const line of createInterface({ input: process.stdin })) {
    const { do: what, ...ask } = JSON.parse(line) as { do: Do } & Record<string, any>
    process.stdout.write(JSON.stringify(await (player[what] as (a: any) => unknown).call(player, ask)) + '\n')
  }
}
