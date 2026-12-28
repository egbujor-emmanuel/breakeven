/** Chain state in memory: byte-ordered keys, nested undo, cheap forks. Keys are latin1 strings, so string order is byte order. */
export type Bytes = Uint8Array

const NodeBuffer = (globalThis as any).Buffer
export const toKey: (b: Bytes) => string = NodeBuffer
  ? (b) => NodeBuffer.from(b.buffer, b.byteOffset, b.length).latin1Slice()
  : (b) => {
      let s = ''
      for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096))
      return s
    }
export const fromKey = (s: string): Bytes => Uint8Array.from(s, (c) => c.charCodeAt(0))

type Undo = Map<string, Bytes | undefined>

export class Store {
  private data: Map<string, Bytes>
  private order: string[] | null = null
  private undo: Undo[] = []

  constructor(data: Map<string, Bytes> = new Map()) {
    this.data = data
  }

  get size(): number {
    return this.data.size
  }
  get(k: string): Bytes | undefined {
    return this.data.get(k)
  }
  has(k: string): boolean {
    return this.data.has(k)
  }
  entries(): IterableIterator<[string, Bytes]> {
    return this.data.entries()
  }

  set(k: string, v: Bytes | undefined): void {
    const old = this.data.get(k)
    const top = this.undo[this.undo.length - 1]
    if (top && !top.has(k)) top.set(k, old)
    if (v === undefined) {
      if (old === undefined) return
      this.data.delete(k)
      if (this.order) this.order.splice(this.lowerBound(k), 1)
      return
    }
    this.data.set(k, v)
    if (old === undefined && this.order) this.order.splice(this.lowerBound(k), 0, k)
  }

  /** First index whose key is >= k. */
  private lowerBound(k: string): number {
    const a = this.keys()
    let lo = 0,
      hi = a.length
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (a[m]! < k) lo = m + 1
      else hi = m
    }
    return lo
  }
  keys(): string[] {
    return (this.order ??= [...this.data.keys()].sort((a, b) => (a < b ? -1 : 1)))
  }
  next(k: string): string | undefined {
    const i = this.lowerBound(k),
      a = this.keys()
    return a[i] === k ? a[i + 1] : a[i]
  }
  withPrefix(p: string): string[] {
    const a = this.keys(),
      out: string[] = []
    for (let i = this.lowerBound(p); i < a.length && a[i]!.startsWith(p); i++) out.push(a[i]!)
    return out
  }

  begin(): void {
    this.undo.push(new Map())
  }
  commit(): void {
    const top = this.undo.pop(),
      below = this.undo[this.undo.length - 1]
    if (!top) throw new Error('commit without begin')
    if (below) for (const [k, v] of top) if (!below.has(k)) below.set(k, v)
  }
  rollback(): void {
    const top = this.undo.pop()
    if (!top) throw new Error('rollback without begin')
    const outer = this.undo
    this.undo = []
    for (const [k, v] of top) this.set(k, v)
    this.undo = outer
  }
  get depth(): number {
    return this.undo.length
  }
  unwindTo(depth: number): void {
    while (this.undo.length > depth) this.rollback()
  }

  /** Values are never edited in place, so a fork only copies the table. */
  fork(): Store {
    const s = new Store(new Map(this.data))
    s.order = this.order ? [...this.order] : null
    return s
  }
}
