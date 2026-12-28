/** Finds places in compiled chain code where one small slip would change a sum or a comparison. */
import type { Bytes } from './host.ts'

export interface Site {
  id: number
  fn: number
  name: string
  at: number
  from: number
  to: number
  kind: string
}

/** One-byte swaps, so a hidden bug never moves any other code. */
const SWAPS: Record<number, [to: number, kind: string]> = {
  0x7c: [0x7d, 'add became subtract'],
  0x7d: [0x7c, 'subtract became add'],
  0x7e: [0x7c, 'multiply became add'],
  0x54: [0x58, 'less-than became at-most'],
  0x58: [0x54, 'at-most became less-than'],
  0x56: [0x5a, 'more-than became at-least'],
  0x5a: [0x56, 'at-least became more-than'],
  0x51: [0x52, 'equal became different'],
  0x52: [0x51, 'different became equal'],
}

export class Cursor {
  b: Bytes
  at: number
  constructor(b: Bytes, at = 0) {
    this.b = b
    this.at = at
  }
  byte(): number {
    return this.b[this.at++]!
  }
  leb(): number {
    let r = 0,
      s = 0,
      x
    do {
      x = this.b[this.at++]!
      r += (x & 127) * 2 ** s
      s += 7
    } while (x & 128)
    return r
  }
  skipLeb(): void {
    while (this.b[this.at++]! & 128);
  }
  skip(n: number): void {
    this.at += n
  }
  text(): string {
    const n = this.leb(),
      s = new TextDecoder().decode(this.b.subarray(this.at, this.at + n))
    this.at += n
    return s
  }
}
export const lebOf = (n: number): number[] => {
  const o: number[] = []
  do {
    const x = n & 127
    n = Math.floor(n / 128)
    o.push(n ? x | 128 : x)
  } while (n)
  return o
}

export interface Section {
  id: number
  start: number
  body: number
  end: number
}
export function sections(b: Bytes): Section[] {
  const c = new Cursor(b, 8),
    out: Section[] = []
  while (c.at < b.length) {
    const start = c.at,
      id = c.byte(),
      size = c.leb()
    out.push({ id, start, body: c.at, end: c.at + size })
    c.at += size
  }
  return out
}

/** Step over one instruction; returns its opcode. */
export function step(c: Cursor): number {
  const op = c.byte()
  if (op === 0x02 || op === 0x03 || op === 0x04 || op === 0x41 || op === 0x42) c.skipLeb()
  else if (op === 0x0c || op === 0x0d || op === 0x10 || (op >= 0x20 && op <= 0x26) || op === 0xd0 || op === 0xd2)
    c.skipLeb()
  else if (op === 0x0e) {
    for (let n = c.leb() + 1; n > 0; n--) c.skipLeb()
  } else if (op === 0x11) {
    c.skipLeb()
    c.skipLeb()
  } else if (op >= 0x28 && op <= 0x3e) {
    c.skipLeb()
    c.skipLeb()
  } else if (op === 0x3f || op === 0x40) c.skip(1)
  else if (op === 0x43) c.skip(4)
  else if (op === 0x44) c.skip(8)
  else if (op === 0x1c) {
    for (let n = c.leb(); n > 0; n--) c.skip(1)
  } else if (op === 0xfc) {
    const sub = c.leb()
    if (sub === 8 || sub === 10 || sub === 12 || sub === 14) {
      c.skipLeb()
      c.skipLeb()
    } else if (sub > 7) c.skipLeb()
  } else if (op >= 0xfd) throw new Error('unexpected instruction ' + op.toString(16))
  return op
}

function functionNames(b: Bytes): Map<number, string> {
  const out = new Map<number, string>()
  for (const s of sections(b)) {
    if (s.id !== 0) continue
    const c = new Cursor(b, s.body)
    if (c.text() !== 'name') continue
    while (c.at < s.end) {
      const kind = c.byte(),
        size = c.leb(),
        end = c.at + size
      if (kind === 1)
        for (let n = c.leb(); n > 0; n--) {
          const i = c.leb()
          out.set(i, c.text())
        }
      c.at = end
    }
  }
  return out
}
function importedFunctions(b: Bytes): number {
  const s = sections(b).find((x) => x.id === 2)!,
    c = new Cursor(b, s.body)
  let fns = 0
  for (let n = c.leb(); n > 0; n--) {
    c.text()
    c.text()
    const kind = c.byte()
    if (kind === 0) {
      c.leb()
      fns++
    } else if (kind === 1) {
      c.skip(1)
      if (c.leb() & 1) {
        c.leb()
        c.leb()
      } else c.leb()
    } else if (kind === 2) {
      if (c.leb() & 1) {
        c.leb()
        c.leb()
      } else c.leb()
    } else c.skip(2)
  }
  return fns
}
/** _ZN15pallet_subtensor7staking...17h<hash>E -> pallet_subtensor::staking::... */
export function readable(mangled: string): string {
  const m = /^_ZN(.*)E/.exec(mangled)
  if (!m) return mangled
  let s = m[1]!
  const parts: string[] = []
  for (let n; (n = /^(\d+)/.exec(s)); ) {
    const len = Number(n[1])
    parts.push(s.slice(n[1]!.length, n[1]!.length + len))
    s = s.slice(n[1]!.length + len)
  }
  if (/^h[0-9a-f]{16}$/.test(parts.at(-1) ?? '')) parts.pop()
  return parts
    .join('::')
    .replace(/\$LT\$/g, '<')
    .replace(/\$GT\$/g, '>')
    .replace(/\$u20\$/g, ' ')
    .replace(/\$u7b\$/g, '{')
    .replace(/\$u7d\$/g, '}')
    .replace(/\$C\$/g, ',')
    .replace(/\$RF\$/g, '&')
    .replace(/\.\./g, '::')
}

interface Body {
  fn: number
  sizeAt: number
  start: number
  end: number
}
function bodies(b: Bytes): { list: Body[]; section: Section } {
  const section = sections(b).find((x) => x.id === 10)!,
    c = new Cursor(b, section.body),
    base = importedFunctions(b),
    list: Body[] = []
  const n = c.leb()
  for (let i = 0; i < n; i++) {
    const sizeAt = c.at,
      size = c.leb()
    list.push({ fn: base + i, sizeAt, start: c.at, end: c.at + size })
    c.at += size
  }
  return { list, section }
}

/** Every place in the chosen functions where a one-byte slip is possible. */
export function findSites(b: Bytes, wanted: (name: string) => boolean): Site[] {
  const names = functionNames(b),
    out: Site[] = []
  for (const f of bodies(b).list) {
    const name = readable(names.get(f.fn) ?? '')
    if (!wanted(name)) continue
    const c = new Cursor(b, f.start)
    for (let n = c.leb(); n > 0; n--) {
      c.leb()
      c.skip(1)
    }
    while (c.at < f.end) {
      const at = c.at,
        op = step(c),
        swap = SWAPS[op]
      if (swap) out.push({ id: out.length, fn: f.fn, name, at, from: op, to: swap[0], kind: swap[1] })
    }
  }
  return out
}
export function plant(b: Bytes, s: Site): Bytes {
  if (b[s.at] !== s.from) throw new Error('this place belongs to a different version')
  const out = new Uint8Array(b)
  out[s.at] = s.to
  return out // a true copy: Buffer.slice would edit the original
}

type Insert = readonly [at: number, code: readonly number[]]
/** Rebuild the code with extra instructions slipped in between existing ones. */
function weave(b: Bytes, inserts: Map<number, Insert[]>, spare = false): Bytes {
  const { list, section } = bodies(b),
    chunks: Bytes[] = []
  let total = 0
  const push = (x: Bytes) => {
    chunks.push(x)
    total += x.length
  }
  push(Uint8Array.from(lebOf(list.length)))
  for (const f of list) {
    const mine = inserts.get(f.fn)
    if (!mine) {
      push(b.subarray(f.sizeAt, f.end))
      continue
    }
    const parts: Bytes[] = []
    let from = f.start,
      size = 0
    const add = (x: Bytes) => {
      parts.push(x)
      size += x.length
    }
    if (spare) {
      const c = new Cursor(b, f.start),
        groups = c.leb(),
        first = c.at
      for (let i = 0; i < groups; i++) {
        c.leb()
        c.skip(1)
      }
      add(Uint8Array.from(lebOf(groups + 1)))
      add(b.subarray(first, c.at))
      add(Uint8Array.of(2, 0x7e))
      from = c.at
    } // room for two more numbers
    for (const [at, code] of mine) {
      add(b.subarray(from, at))
      add(Uint8Array.from(code))
      from = at
    }
    add(b.subarray(from, f.end))
    push(Uint8Array.from(lebOf(size)))
    parts.forEach(push)
  }
  const head = Uint8Array.from([10, ...lebOf(total)]),
    out = new Uint8Array(section.start + head.length + total + b.length - section.end)
  out.set(b.subarray(0, section.start))
  let at = section.start
  out.set(head, at)
  at += head.length
  for (const x of chunks) {
    out.set(x, at)
    at += x.length
  }
  out.set(b.subarray(section.end), at)
  return out
}
/** A copy that marks every place it passes, one byte each, starting at `area`. */
export function withFootprints(b: Bytes, sites: readonly Site[], area: number): Bytes {
  const by = new Map<number, Insert[]>()
  for (const s of sites) {
    const one: Insert = [s.at, [0x41, ...sleb(area + s.id), 0x41, 1, 0x3a, 0, 0]],
      l = by.get(s.fn)
    if (l) l.push(one)
    else by.set(s.fn, [one])
  }
  return weave(b, by)
}
/** How many values each function already holds, so new ones can be numbered after them. */
function heldValues(b: Bytes): Map<number, number> {
  const at = (id: number) => new Cursor(b, sections(b).find((x) => x.id === id)!.body),
    t = at(1),
    params: number[] = [],
    out = new Map<number, number>()
  for (let n = t.leb(); n > 0; n--) {
    if (t.byte() !== 0x60) throw new Error('unexpected function type')
    const p = t.leb()
    t.skip(p)
    t.skip(t.leb())
    params.push(p)
  }
  const f = at(3)
  f.leb()
  for (const body of bodies(b).list) {
    let held = params[f.leb()]!
    const c = new Cursor(b, body.start)
    for (let n = c.leb(); n > 0; n--) {
      held += c.leb()
      c.skip(1)
    }
    out.set(body.fn, held)
  }
  return out
}
/** A copy that works out both the real and the slipped answer at every place, keeps the real one, and marks the places where they ever differed.
 *  A list that never makes them differ plays out exactly the same with that bug hidden, so it cannot catch it. */
export function withDifferences(b: Bytes, sites: readonly Site[], area: number): Bytes {
  const by = new Map<number, Insert[]>(),
    held = heldValues(b)
  for (const s of sites) {
    const x = lebOf(held.get(s.fn)!),
      y = lebOf(held.get(s.fn)! + 1),
      mark = [0x41, ...sleb(area + s.id)],
      both = (op: number) => [0x20, ...x, 0x20, ...y, op]
    const code = [
      0x21,
      ...y,
      0x21,
      ...x,
      ...mark,
      ...mark,
      0x2d,
      0,
      0,
      ...both(s.from),
      ...both(s.to),
      s.from >= 0x7c ? 0x52 : 0x47,
      0x72,
      0x3a,
      0,
      0,
      0x20,
      ...x,
      0x20,
      ...y,
    ]
    const one: Insert = [s.at, code],
      l = by.get(s.fn)
    if (l) l.push(one)
    else by.set(s.fn, [one])
  }
  return weave(b, by, true)
}
/** A copy that counts down at every loop turn and stops at zero, so nothing can run forever and every machine stops at the same point. */
export function withLoopLimit(b: Bytes, counter: number): Bytes {
  const by = new Map<number, Insert[]>(),
    a = sleb(counter)
  const code = [
    0x41,
    ...a,
    0x41,
    ...a,
    0x28,
    2,
    0,
    0x41,
    1,
    0x6b,
    0x36,
    2,
    0,
    0x41,
    ...a,
    0x28,
    2,
    0,
    0x45,
    0x04,
    0x40,
    0x00,
    0x0b,
  ]
  for (const f of bodies(b).list) {
    const c = new Cursor(b, f.start),
      mine: Insert[] = []
    for (let n = c.leb(); n > 0; n--) {
      c.leb()
      c.skip(1)
    }
    while (c.at < f.end) if (step(c) === 0x03) mine.push([c.at, code])
    if (mine.length) by.set(f.fn, mine)
  }
  return weave(b, by)
}
const sleb = (n: number): number[] => {
  const o: number[] = []
  for (;;) {
    const x = n & 127
    n >>= 7
    if ((n === 0 && !(x & 64)) || (n === -1 && x & 64)) {
      o.push(x)
      return o
    }
    o.push(x | 128)
  }
}
