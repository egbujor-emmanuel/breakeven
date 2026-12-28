/** A private Bittensor: the real released code, a fresh start, a fixed clock. The same list always gives the same answer. */
import { TypeRegistry, Metadata, expandMetadata } from '@polkadot/types'
import { Keyring } from '@polkadot/keyring'
import { waitReady } from '@polkadot/wasm-crypto'
import { compactToU8a, bnToU8a, stringToU8a, compactStripLength } from '@polkadot/util'
import { Runtime, Session, type Work } from './runtime.ts'
import { Store, toKey } from './store.ts'
import { concat, ChainPanic, type Bytes } from './host.ts'

const BLOCK_MS = 12_000,
  CLOCK_START = 1_767_225_600_000
export const START_COINS = 1_000_000_000_000_000
export const PEOPLE = ['Alice', 'Bob', 'Charlie', 'Dave', 'Eve', 'Ferdie'] as const
export type Act = readonly [who: string, call: { toU8a(): Bytes }]

const prefixed = (b: Bytes): Bytes => concat(compactToU8a(b.length), b)
const merge = (a: any, b: any): any => {
  const o = { ...a }
  for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(a[k] ?? {}, b[k]) : b[k]
  return o
}

/** What a runtime version knows about itself. Slow to read (metadata), so it is read once and shared. */
export class Spec {
  readonly runtime: Runtime
  readonly reg = new TypeRegistry()
  readonly api: ReturnType<typeof expandMetadata>
  readonly keyring: Keyring
  private addresses = new Map<string, string>()
  private constructor(runtime: Runtime) {
    this.runtime = runtime
    const raw = compactStripLength(runtime.call(new Store(), 'Metadata_metadata', new Uint8Array(0)))[1]
    const md = new Metadata(this.reg, raw)
    const warn = console.warn
    console.warn = () => {} // the library warns about extensions that carry no data
    try {
      this.reg.setMetadata(md)
    } finally {
      console.warn = warn
    }
    this.api = expandMetadata(this.reg, md)
    this.keyring = new Keyring({ type: 'sr25519' })
  }
  static async load(wasm: Bytes): Promise<Spec> {
    await waitReady()
    return new Spec(new Runtime(wasm))
  }
  /** Same version description, different code: used for the copies that hide a bug. */
  withCode(wasm: Bytes): Spec {
    return Object.assign(Object.create(Spec.prototype), this, { runtime: new Runtime(wasm) })
  }
  address(name: string): string {
    let a = this.addresses.get(name)
    if (!a) this.addresses.set(name, (a = this.keyring.addFromUri('//' + name).address))
    return a
  }
}

export class Chain {
  spec: Spec
  store: Store
  height = 0
  time = CLOCK_START
  /** Shared by every block this copy makes. A fresh copy starts at zero. */
  work: Work = { used: 0, max: Infinity }
  constructor(spec: Spec, store = new Store()) {
    this.spec = spec
    this.store = store
  }

  fork(spec = this.spec): Chain {
    const c = new Chain(spec, this.store.fork())
    c.height = this.height
    c.time = this.time
    return c
  }
  private session: Session | null = null
  /** Called with each block's instance before it is thrown away. */
  onClose: ((s: Session) => void) | null = null
  private run(method: string, args: Bytes = new Uint8Array(0)): Bytes {
    return (this.session ?? new Session(this.spec.runtime, this.store, this.work)).call(method, args)
  }

  /** Ask the runtime questions without changing anything. */
  asking(): (method: string, args: Bytes) => Bytes {
    const s = new Session(this.spec.runtime, this.store.fork())
    return (m, a) => s.call(m, a)
  }

  start(patch: object): void {
    const reply = this.run('GenesisBuilder_get_preset', Uint8Array.of(0))
    const preset = JSON.parse(new TextDecoder().decode(compactStripLength(reply.subarray(1))[1]))
    const out = this.run('GenesisBuilder_build_state', prefixed(stringToU8a(JSON.stringify(merge(preset, patch)))))
    if (out[0] !== 0) throw new Error('start refused: ' + new TextDecoder().decode(out.subarray(1)))
  }

  open(): void {
    this.height++
    this.time += BLOCK_MS
    this.session = new Session(this.spec.runtime, this.store, this.work)
    const slot = bnToU8a(BigInt(this.time / BLOCK_MS), { bitLength: 64, isLe: true })
    const digest = concat(Uint8Array.of(4, 6), stringToU8a('aura'), compactToU8a(8), slot)
    this.run(
      'Core_initialize_block',
      concat(new Uint8Array(32).fill(this.height & 255), compactToU8a(this.height), new Uint8Array(64), digest),
    )
    this.run(
      'BlockBuilder_apply_extrinsic',
      prefixed(concat(Uint8Array.of(4), this.spec.api.tx.timestamp!.set!(this.time).toU8a())),
    )
  }
  close(): void {
    this.run('BlockBuilder_finalize_block')
    this.onClose?.(this.session!)
    this.session = null
  }

  /** One person does one thing. 'ok', or the chain's own reason for refusing. */
  act([who, call]: Act): string {
    const id = this.spec.keyring.decodeAddress(this.spec.address(who))
    const nonce = (this.read('system', 'account', id) as any).nonce.toNumber()
    const body = concat(
      Uint8Array.of(0x84, 0),
      id,
      Uint8Array.of(1),
      new Uint8Array(64),
      Uint8Array.of(0),
      compactToU8a(nonce),
      compactToU8a(0),
      Uint8Array.of(0),
      call.toU8a(),
    )
    const r = this.run('BlockBuilder_apply_extrinsic', prefixed(body))
    if (r[0] === 0 && r[1] === 0) return 'ok'
    if (r[0] !== 0)
      return 'not accepted: ' + this.spec.reg.createType('TransactionValidityError', r.subarray(1)).toString()
    const d: any = this.spec.reg.createType('DispatchError', r.subarray(2))
    if (!d.isModule) return d.toString()
    const e = this.spec.reg.findMetaError(d.asModule)
    return `${e.section}.${e.name}`
  }
  block(acts: readonly Act[] = []): string[] {
    this.open()
    const out = acts.map((a) => this.act(a))
    this.close()
    return out
  }

  /** Admin orders report failure only in the event log. */
  adminErrors(): string[] {
    const raw = this.store.get(toKey(compactStripLength(this.entry('system', 'events')())[1])),
      out: string[] = []
    if (raw)
      for (const { event } of this.spec.reg.createType('Vec<EventRecord>', raw) as any)
        if (event.section === 'sudo' && event.method === 'Sudid' && event.data[0].isErr) {
          const d = event.data[0].asErr,
            e = d.isModule ? this.spec.reg.findMetaError(d.asModule) : null
          out.push(e ? `${e.section}.${e.name}` : d.toString())
        }
    return out
  }
  private entry(section: string, item: string): any {
    return this.spec.api.query[section]?.[item]
  }
  read(section: string, item: string, ...args: unknown[]): unknown {
    const e = this.entry(section, item),
      t = e.meta.type,
      ty = this.spec.reg.createLookupType(t.isPlain ? t.asPlain : t.asMap.value)
    const raw = this.store.get(toKey(compactStripLength(e(...args))[1]))
    return this.spec.reg.createType(
      ty as any,
      raw ?? (e.meta.modifier.isOptional ? undefined : e.meta.fallback.toU8a(true)),
    )
  }
  /** The same answer a real node gives in JSON: null when an optional value is not there. */
  json(section: string, item: string, ...args: unknown[]): any {
    const e = this.entry(section, item)
    return e.meta.modifier.isOptional && !this.store.get(toKey(compactStripLength(e(...args))[1]))
      ? null
      : (this.read(section, item, ...args) as any).toJSON()
  }
  /** Every raw value in a table, with its key after the table's own prefix. */
  *table(section: string, item: string): Generator<[key: string, value: Bytes]> {
    const e = this.entry(section, item)
    if (!e) return
    const p = toKey(e.keyPrefix())
    for (const k of this.store.withPrefix(p)) yield [k.slice(p.length), this.store.get(k)!]
  }
  forget(section: string, item: string): void {
    this.store.set(toKey(compactStripLength(this.entry(section, item)())[1]), undefined)
  }
  /** Write one whole number straight into the state. Only for setting up a starting world. */
  put(section: string, item: string, n: bigint): void {
    this.store.set(toKey(compactStripLength(this.entry(section, item)())[1]), bnToU8a(n, { bitLength: 64, isLe: true }))
  }
  has(section: string, item: string): boolean {
    return !!this.entry(section, item)
  }
}
export { ChainPanic }
