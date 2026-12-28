/** Two copies of the same network. One stays on the old release, one takes the upgrade. The same list plays on both. Who ends up with different money? */
import { compactFromU8a } from '@polkadot/util'
import type { Chain, Spec } from './chain.ts'
import { ChainPanic } from './host.ts'
import { play, checkList, BadList, LIMITS, type List, type Told } from './list.ts'
import { gaps } from './rules.ts'
import { NETS } from './world.ts'

/** What one person can point at and call theirs, in the chain's smallest unit. */
export type Purse = Map<string, bigint>
export interface Change {
  who: string
  what: string
  before: bigint
  after: bigint
}
/** `both`: played on both. `new action` / `removed action`: only one release knows it. `halts new` / `halts old`: that release stops the whole chain. `neither`: too new for both. */
export type Outcome = 'both' | 'new action' | 'removed action' | 'halts new' | 'halts old' | 'neither'
/** `before` is null when the old release could not play the list at all. */
export interface Book {
  book: string
  before: bigint | null
  after: bigint
}
export interface Compared {
  outcome: Outcome
  why: string | null
  changes: Change[]
  answers: { step: number; before: string; after: string }[]
  books: Book[]
  /** Actions the new release accepted, and all it was asked. */ accepted: [number, number]
  /** Actions the new release turned down, and its reason. */ refused: { step: number; why: string }[]
}

/** Subnet 1 is written straight into the first block by the preset, not opened by a person, so its counter starts out of step in our network only. */
const BOOKS = NETS.filter((n) => n > 1)
const POOL = [
  ['subnetTAO', 'TAO in the pool'],
  ['subnetAlphaIn', 'coins in the pool'],
] as const
const LOANS = [
  ['positions', 'short'],
  ['longPositions', 'long'],
  ['buyLongPositions', 'bought long'],
] as const
const HOTKEYS = ['hk', 'h2'] as const
/** Coins, what each person has staked with each hotkey, and what sits in open loans, read through the chain's own functions and tables. */
export function purses(c: Chain): Purse {
  const ask = c.asking(),
    out: Purse = new Map(),
    people = LIMITS.people,
    raw = (n: string) => c.spec.keyring.decodeAddress(c.spec.address(n))
  const hot = people.flatMap((p) => HOTKEYS.map((h) => `${p}_${h}`))
  const hotId = new Map(hot.map((h) => [h, raw(h)]))
  for (const p of people) {
    const a: any = c.read('system', 'account', raw(p))
    out.set(`${p}|coins`, BigInt(String(a.data.free)) + BigInt(String(a.data.reserved)))
    for (const h of hot)
      for (const net of [0, ...BOOKS]) {
        const s = stakeOf(ask, hotId.get(h)!, raw(p), net)
        if (s) out.set(`${p}|stake on subnet ${net} with ${h}`, s)
      }
  }
  for (const net of BOOKS)
    for (const [item, what] of POOL)
      out.set(`Pool|${what} of subnet ${net}`, BigInt(String(c.read('subtensorModule', item, net))))
  const names = new Map(people.map((p) => [String.fromCharCode(...raw(p)), p]))
  for (const [item, kind] of LOANS)
    for (const [k, v] of c.table('lending', item)) {
      const net = k.charCodeAt(0) | (k.charCodeAt(1) << 8),
        owner = names.get(k.slice(-32)) ?? 'Someone',
        t = c.spec.api.query.lending![item]!.meta.type.asMap.value
      for (const [field, x] of Object.entries(
        (c.spec.reg.createType(c.spec.reg.createLookupType(t) as any, v) as any).toJSON() as object,
      ))
        if (typeof x === 'number' || /^0x[0-9a-f]+$/.test(String(x)))
          out.set(`${owner}|${kind} on subnet ${net}, ${field}`, BigInt(x as string | number))
    }
  return out
}
/** The runtime's own answer to "how much does this person have staked here". */
function stakeOf(ask: ReturnType<Chain['asking']>, hotkey: Uint8Array, coldkey: Uint8Array, net: number): bigint {
  const args = new Uint8Array(66)
  args.set(hotkey, 0)
  args.set(coldkey, 32)
  args[64] = net & 255
  args[65] = net >> 8
  const r = ask('StakeInfoRuntimeApi_get_stake_info_for_hotkey_coldkey_netuid', args)
  if (r[0] !== 1) return 0n
  // hotkey, coldkey, then compact numbers: subnet, stake, ...
  const [skip] = compactFromU8a(r.subarray(65))
  return BigInt(String(compactFromU8a(r.subarray(65 + skip))[1]))
}
/** An upgrade the way the real network takes it: same state, new code, then one empty block where the release does its one-off work. */
type Run = { c: Chain; told: Told[] } | { bad: string } | { halt: string }
function runOn(world: Chain, spec: Spec, list: List, most = Infinity): Run {
  const c = world.fork(spec)
  c.work.max = most
  try {
    c.block()
    return { c, told: play(c, checkList(spec, list)) }
  } catch (e) {
    if (e instanceof BadList) return { bad: e.message }
    if (e instanceof ChainPanic) return { halt: e.message.slice(0, 200) }
    throw e
  }
}

const took = (told: Told[]): Pick<Compared, 'accepted' | 'refused'> => ({
  accepted: [told.filter((t) => t.answer === 'ok').length, told.length],
  refused: told.filter((t) => t.answer !== 'ok').map((t) => ({ step: t.step, why: t.answer })),
})

/** `patience`: how many times the old release's work the new one may use before it counts as a chain that never finishes. */
export function compare(world: Chain, oldSpec: Spec, newSpec: Spec, list: List, patience = Infinity): Compared {
  const a = runOn(world, oldSpec, list),
    b = runOn(world, newSpec, list, 'c' in a ? a.c.work.used * patience : Infinity),
    only = (outcome: Outcome, why: string, books: Book[] = [], told: Told[] = []): Compared => ({
      outcome,
      why,
      changes: [],
      answers: [],
      books,
      ...took(told),
    })
  if ('halt' in b) return only('halts new', b.halt)
  if ('bad' in b) return only('bad' in a ? 'neither' : 'removed action', b.bad)
  const gb = gaps(b.c, BOOKS),
    name = (g: { rule: string; net?: number }) => g.rule + (g.net ?? '')
  if ('halt' in a) return only('halts old', a.halt)
  if ('bad' in a)
    return only(
      'new action',
      a.bad,
      gb.filter((g) => g.off).map((g) => ({ book: name(g), before: null, after: g.off })),
      b.told,
    ) // nothing to compare with, but its books must still balance
  const pa = purses(a.c),
    pb = purses(b.c),
    ga = gaps(a.c, BOOKS)
  return {
    outcome: 'both',
    why: null,
    ...took(b.told),
    changes: [...new Set([...pa.keys(), ...pb.keys()])].flatMap((k) => {
      const [who, what] = k.split('|') as [string, string],
        before = pa.get(k) ?? 0n,
        after = pb.get(k) ?? 0n
      return before === after ? [] : [{ who, what, before, after }]
    }),
    answers: a.told.flatMap((t, i) =>
      t.answer === b.told[i]!.answer ? [] : [{ step: t.step, before: t.answer, after: b.told[i]!.answer }],
    ),
    books: gb.flatMap((g, i) => (g.off || ga[i]!.off ? [{ book: name(g), before: ga[i]!.off, after: g.off }] : [])),
  }
}
