/** What a miner sends: plain data. A list is people doing things, with waits between. Nothing in it can run on your machine. */
import type { Chain, Spec } from './chain.ts'

export type Arg = string | number | boolean | null | Arg[]
export type Step = readonly ['wait', number] | readonly [who: string, action: string, ...args: Arg[]]
export type List = readonly Step[]

export const LIMITS = {
  steps: 60,
  blocks: 120,
  wait: 40,
  bytes: 8_000,
  vector: 16,
  people: ['Alice', 'Bob', 'Charlie', 'Dave', 'Eve', 'Ferdie'],
} as const
/** How long a list keeps a validator busy: one for each action, one for each block waited. */
export const lengthOf = (l: List): number => l.reduce((n, s) => n + (s[0] === 'wait' ? (s[1] as number) : 1), 0)
/** Only parts of the chain where people move money. Nobody gets the admin key. */
export const OPEN_PALLETS = [
  'subtensorModule',
  'balances',
  'lending',
  'crowdloan',
  'swap',
  'limitOrders',
  'proxy',
] as const

export class BadList extends Error {}
const isPerson = (n: string) => (LIMITS.people as readonly string[]).includes(n.replace(/_h[a-z0-9]$/, ''))

/** Refuse anything that is not a small, plain list before the chain ever sees it. */
export function checkList(spec: Spec, raw: unknown): List {
  const fail = (m: string): never => {
    throw new BadList(m)
  }
  if (!Array.isArray(raw) || raw.length === 0) return fail('a list needs at least one step')
  if (raw.length > LIMITS.steps) fail(`a list has at most ${LIMITS.steps} steps`)
  if (JSON.stringify(raw).length > LIMITS.bytes) fail(`a list has at most ${LIMITS.bytes} characters`)
  let blocks = 0
  const arg = (a: unknown, depth: number): void => {
    if (a === null || typeof a === 'boolean') return
    if (typeof a === 'number')
      return void (Number.isSafeInteger(a) || fail('numbers must be whole; write big ones as text'))
    if (typeof a === 'string')
      return void (a.startsWith('@')
        ? isPerson(a.slice(1)) || fail(`nobody here is called ${a.slice(1, 40)}`)
        : /^(-?\d{1,39}|0x[0-9a-fA-F]{0,256})$/.test(a) || fail('text must be a number, 0x data or @person'))
    if (Array.isArray(a)) {
      if (depth > 2 || a.length > LIMITS.vector) fail('nested lists are too large')
      a.forEach((x) => arg(x, depth + 1))
      return
    }
    fail('only numbers, text, true, false, null and lists are allowed')
  }
  for (const s of raw as unknown[]) {
    if (!Array.isArray(s) || typeof s[0] !== 'string') return fail('each step is a small list starting with a name')
    if (s[0] === 'wait') {
      if (s.length !== 2 || !Number.isInteger(s[1]) || s[1] < 1 || s[1] > LIMITS.wait)
        fail(`wait takes 1 to ${LIMITS.wait}`)
      blocks += s[1] as number
      continue
    }
    if (!isPerson(s[0])) fail(`nobody here is called ${s[0].slice(0, 40)}`)
    const action = typeof s[1] === 'string' ? s[1] : '',
      [pallet = '', call = '', ...more] = action.split('.')
    if (more.length) fail('an action is written pallet.action')
    const f: any =
      (OPEN_PALLETS as readonly string[]).includes(pallet) && Object.hasOwn(spec.api.tx[pallet] ?? {}, call)
        ? (spec.api.tx[pallet] as any)[call]
        : undefined
    if (!f) return fail(`there is no action called ${action.slice(0, 60)}`)
    if (
      pallet === 'proxy' ||
      f.meta.args.some((a: any, i: number) => /RuntimeCall/.test(String(a.typeName)) && s[i + 2] !== null)
    )
      fail('actions inside actions are not allowed')
    if (f.meta.args.length !== s.length - 2) fail(`${pallet}.${call} takes ${f.meta.args.length} values`)
    s.slice(2).forEach((a) => arg(a, 0))
  }
  if (blocks > LIMITS.blocks) fail(`a list waits at most ${LIMITS.blocks} blocks in total`)
  return raw as List
}

const resolve = (spec: Spec, a: Arg): unknown =>
  typeof a === 'string' && a.startsWith('@')
    ? spec.address(a.slice(1))
    : Array.isArray(a)
      ? a.map((x) => resolve(spec, x))
      : a
export function callOf(spec: Spec, s: Step): { toU8a(): Uint8Array } {
  const [pallet, call] = String(s[1]).split('.') as [string, string]
  try {
    return (spec.api.tx[pallet] as any)[call](...s.slice(2).map((a) => resolve(spec, a as Arg)))
  } catch {
    throw new BadList(`the values for ${s[1]} do not fit`)
  }
}
export interface Told {
  step: number
  answer: string
}
/** Play a list. `look` runs at the end of every block; return true from it to stop early. */
export function play(c: Chain, list: List, look: (c: Chain, step: number) => boolean | void = () => {}): Told[] {
  const told: Told[] = [],
    calls = list.map((s) => (s[0] === 'wait' ? null : callOf(c.spec, s)))
  for (let i = 0; i < list.length; ) {
    c.open()
    let j = i
    while (j < list.length && calls[j]) {
      told.push({ step: j, answer: c.act([list[j]![0], calls[j]!]) })
      j++
    }
    c.close()
    if (look(c, j)) return told
    if (j < list.length) {
      for (let n = list[j]![1] as number; n > 0; n--) {
        c.block()
        if (look(c, j)) return told
      }
      j++
    }
    i = j
  }
  return told
}
