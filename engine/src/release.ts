/** Two copies of the same network. One stays on the old release, one takes the upgrade. The same list plays on both. Who ends up with different money? */
import { compactFromU8a } from '@polkadot/util'
import type { Chain, Spec } from './chain.ts'
import { ChainPanic } from './host.ts'
import { play, checkList, BadList, LIMITS, type List, type Told } from './list.ts'
import { gaps } from './rules.ts'
import { NETS } from './world.ts'

/** What one person can point at and call theirs, in the chain's smallest unit. */
export type Purse = Map<string, bigint>
export interface Change { who: string; what: string; before: bigint; after: bigint }
export interface Compared { changes: Change[]; answers: { step: number; before: string; after: string }[]; stopped: string | null; books: { book: string; before: bigint; after: bigint }[] }

const HOTKEYS = ['hk', 'h2'] as const
/** Coins, what each person has staked with each hotkey, and what sits in open loans, read through the chain's own functions and tables. */
export function purses(c: Chain): Purse {
  const ask = c.asking(), out: Purse = new Map(), people = LIMITS.people, raw = (n: string) => c.spec.keyring.decodeAddress(c.spec.address(n))
  const hot = people.flatMap((p) => HOTKEYS.map((h) => `${p}_${h}`))
  const hotId = new Map(hot.map((h) => [h, raw(h)]))
  for (const p of people) {
    const a: any = c.read('system', 'account', raw(p)); out.set(`${p}|coins`, BigInt(String(a.data.free)) + BigInt(String(a.data.reserved)))
    for (const h of hot) for (const net of [0, ...NETS.filter((n) => n > 1)]) {
      const s = stakeOf(ask, hotId.get(h)!, raw(p), net); if (s) out.set(`${p}|stake on subnet ${net} with ${h}`, s)
    }
  }
  return out
}
/** The runtime's own answer to "how much does this person have staked here". */
function stakeOf(ask: ReturnType<Chain['asking']>, hotkey: Uint8Array, coldkey: Uint8Array, net: number): bigint {
  const args = new Uint8Array(66); args.set(hotkey, 0); args.set(coldkey, 32); args[64] = net & 255; args[65] = net >> 8
  const r = ask('StakeInfoRuntimeApi_get_stake_info_for_hotkey_coldkey_netuid', args)
  if (r[0] !== 1) return 0n
  // hotkey, coldkey, then compact numbers: subnet, stake, ...
  const [skip] = compactFromU8a(r.subarray(65)); return BigInt(String(compactFromU8a(r.subarray(65 + skip))[1]))
}
/** An upgrade the way the real network takes it: same state, new code, then one empty block where the release does its one-off work. */
function runOn(world: Chain, spec: Spec, list: List): { c: Chain; told: Told[] } { const c = world.fork(spec); c.block(); return { c, told: play(c, checkList(spec, list)) } }

export function compare(world: Chain, oldSpec: Spec, newSpec: Spec, list: List): Compared {
  const none = { changes: [], answers: [], books: [] }
  let a: ReturnType<typeof runOn>, b: ReturnType<typeof runOn>
  try { a = runOn(world, oldSpec, list) } catch (e) { if (e instanceof BadList) return { ...none, stopped: 'not possible on the old release: ' + e.message }; throw e }
  try { b = runOn(world, newSpec, list) } catch (e) { if (e instanceof BadList || e instanceof ChainPanic) return { ...none, stopped: 'stops on the new release: ' + e.message.slice(0, 200) }; throw e }
  const pa = purses(a.c), pb = purses(b.c), ga = gaps(a.c, NETS), gb = gaps(b.c, NETS)
  return {
    stopped: null,
    changes: [...new Set([...pa.keys(), ...pb.keys()])].flatMap((k) => { const [who, what] = k.split('|') as [string, string], before = pa.get(k) ?? 0n, after = pb.get(k) ?? 0n; return before === after ? [] : [{ who, what, before, after }] }),
    answers: a.told.flatMap((t, i) => (t.answer === b.told[i]!.answer ? [] : [{ step: t.step, before: t.answer, after: b.told[i]!.answer }])),
    books: ga.flatMap((g, i) => (g.off === gb[i]!.off ? [] : [{ book: g.rule + (g.net ?? ''), before: g.off, after: gb[i]!.off }])),
  }
}
