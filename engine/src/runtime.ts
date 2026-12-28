/** Runs a released Bittensor runtime. Compile once, then every call gets a clean instance. */
import { Store } from './store.ts'
import { Host, ChainPanic, type Bytes } from './host.ts'
import { withLoopLimit } from './wasm.ts'

/** Loop turns one runtime call may take. Real blocks use a small fraction (see test/limits.test.ts). */
export const LOOP_LIMIT = 20_000_000
/** Our own notes sit between the chain's heap start and the heap we hand out: 16 bytes for the loop counter, then footprints. */
export const NOTES = 16

export class Runtime {
  readonly module: WebAssembly.Module
  private names: string[]
  private pages: number
  constructor(wasm: Bytes) {
    this.module = new WebAssembly.Module(wasm as BufferSource)
    this.names = WebAssembly.Module.imports(this.module)
      .filter((i) => i.kind === 'function')
      .map((i) => i.name)
    this.pages = memoryPages(wasm)
  }
  /** A one-off question. */
  call(store: Store, method: string, args: Bytes): Bytes {
    return new Session(this, store).call(method, args)
  }
  boot(store: Store): { host: Host; exports: WebAssembly.Exports } {
    const memory = new WebAssembly.Memory({ initial: this.pages })
    const host = new Host(store, memory),
      have = host.imports(),
      env: Record<string, unknown> = { memory }
    for (const n of this.names)
      env[n] =
        have[n] ??
        (() => {
          throw new ChainPanic(`the private copy has no ${n}`)
        })
    const { exports } = new WebAssembly.Instance(this.module, { env: env as WebAssembly.ModuleImports })
    host.startHeap((exports.__heap_base as WebAssembly.Global).value + this.reserved)
    return { host, exports }
  }
  heapBase(): number {
    return (this.boot(new Store()).exports.__heap_base as WebAssembly.Global).value
  }
  /** Bytes kept free above the heap start for our notes. */
  reserved = NOTES
  /** Released code -> the same code with the loop limit built in. */
  static limited(wasm: Bytes): Bytes {
    return withLoopLimit(wasm, new Runtime(wasm).heapBase())
  }
}

/** Loop turns spent, and how many are allowed. Counted in turns, not seconds, so every machine stops at the same point. */
export interface Work {
  used: number
  max: number
}

/** One block runs in one instance, as it does when a real node imports a block. */
export class Session {
  private runtime: Runtime
  private store: Store
  private live: { host: Host; exports: WebAssembly.Exports } | null = null
  private work: Work
  constructor(runtime: Runtime, store: Store, work: Work = { used: 0, max: Infinity }) {
    this.runtime = runtime
    this.store = store
    this.work = work
  }
  call(method: string, args: Bytes): Bytes {
    const { host, exports } = (this.live ??= this.runtime.boot(this.store)),
      depth = this.store.depth,
      at = host.put(args)
    const base = (exports.__heap_base as WebAssembly.Global).value,
      note = () => new Uint32Array(host.memory.buffer, base, 1)
    const allowed = Math.max(1, Math.min(LOOP_LIMIT, this.work.max - this.work.used))
    note()[0] = allowed
    try {
      const out = host.span((exports[method] as (p: number, n: number) => bigint)(at, args.length))
      this.work.used += allowed - note()[0]!
      return out
    } catch (e) {
      const ranOut = note()[0] === 0
      this.work.used += allowed - note()[0]!
      this.store.unwindTo(depth)
      this.live = null
      if (e instanceof ChainPanic) throw e
      throw new ChainPanic(ranOut ? 'the chain never finished' : host.lastLog || String(e))
    }
  }
  /** Read the footprints left so far. */
  peek(at: number, n: number): Bytes | null {
    return this.live ? this.live.host.read(at, n) : null
  }
}

/** The module imports its memory; read the size it asks for. */
function memoryPages(b: Bytes): number {
  let at = 8
  const skip = () => {
    const n = leb()
    at += n
  }
  const leb = () => {
    let r = 0,
      s = 0,
      x
    do {
      x = b[at++]!
      r += (x & 127) * 2 ** s
      s += 7
    } while (x & 128)
    return r
  }
  while (at < b.length) {
    const id = b[at++],
      size = leb(),
      end = at + size
    if (id !== 2) {
      at = end
      continue
    }
    for (let n = leb(); n > 0; n--) {
      skip()
      skip()
      const kind = b[at++]
      if (kind === 0) leb()
      else if (kind === 2) {
        const flag = leb(),
          min = leb()
        if (flag & 1) leb()
        return min
      } else at += 2
    }
  }
  return 256
}
