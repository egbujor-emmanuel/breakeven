/** The functions a Bittensor runtime asks its node for, in memory. No network, no disk, no keys. */
import { Store, toKey, fromKey, type Bytes } from './store.ts'
export type { Bytes }
import { blake2b, keccak256, sha256, twox } from '@polkadot/wasm-crypto'

const EMPTY = new Uint8Array(0)
export class ChainPanic extends Error {}

const compact = (n: number): Bytes =>
  n < 64
    ? Uint8Array.of(n << 2)
    : n < 16384
      ? Uint8Array.of(((n & 63) << 2) | 1, n >> 6)
      : Uint8Array.of(((n & 63) << 2) | 2, (n >> 6) & 255, (n >> 14) & 255, (n >> 22) & 255)
const readCompact = (b: Bytes): [number, number] => {
  const m = b[0]! & 3
  if (m === 0) return [b[0]! >> 2, 1]
  if (m === 1) return [(b[0]! >> 2) | (b[1]! << 6), 2]
  if (m === 2) return [((b[0]! >> 2) | (b[1]! << 6) | (b[2]! << 14) | (b[3]! << 22)) >>> 0, 4]
  throw new Error('list too long')
}
export const concat = (...p: Bytes[]): Bytes => {
  const out = new Uint8Array(p.reduce((n, x) => n + x.length, 0))
  let at = 0
  for (const x of p) {
    out.set(x, at)
    at += x.length
  }
  return out
}
const u32 = (n: number): Bytes => Uint8Array.of(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255)
const some = (b: Bytes): Bytes => concat(Uint8Array.of(1), b)
const NONE = Uint8Array.of(0)
const SEEN_TWOX_64 = new Map<string, Bytes>(),
  SEEN_TWOX_128 = new Map<string, Bytes>(),
  SEEN_BLAKE = new Map<string, Bytes>()

/** One runtime call = one Host = one fresh wasm instance, exactly as a node does it. */
export class Host {
  memory: WebAssembly.Memory
  private store: Store
  private heap = 0
  private free: number[][] = Array.from({ length: 27 }, () => [])
  lastLog = ''
  private words = new Uint32Array(0)
  private bytes: Bytes = EMPTY

  constructor(store: Store, memory: WebAssembly.Memory) {
    this.store = store
    this.memory = memory
    this.view()
  }
  /** Memory moves when it grows; keep one view of it instead of making thousands. */
  private view(): Bytes {
    if (this.bytes.buffer !== this.memory.buffer) {
      this.bytes = new Uint8Array(this.memory.buffer)
      this.words = new Uint32Array(this.memory.buffer)
    }
    return this.bytes
  }
  startHeap(base: number): void {
    this.heap = (base + 7) & ~7
  }

  alloc(size: number): number {
    const order = Math.max(3, 32 - Math.clz32(Math.max(size, 1) - 1))
    if (order > 25) throw new ChainPanic('allocation too large')
    const reused = this.free[order]!.pop()
    if (reused !== undefined) return reused
    const at = this.heap + 8
    this.heap = at + 2 ** order
    const have = this.view().length
    if (this.heap > have) {
      this.memory.grow(Math.max(Math.ceil((this.heap - have) / 65536), 64))
      this.view()
    }
    this.words[(at - 8) >>> 2] = order
    return at
  }
  private release(p: number): void {
    this.view()
    this.free[this.words[(p - 8) >>> 2]!]!.push(p)
  }
  read(p: number, n: number): Bytes {
    return this.view().slice(p >>> 0, (p >>> 0) + n)
  }
  span(x: bigint): Bytes {
    return this.read(Number(x & 0xffffffffn), Number((x >> 32n) & 0xffffffffn))
  }
  put(b: Bytes): number {
    const p = this.alloc(b.length)
    this.view().set(b, p)
    return p
  }
  give(b: Bytes): bigint {
    return (BigInt(b.length) << 32n) | BigInt(this.put(b))
  }

  private readInto(v: Bytes | undefined, out: bigint, offset: number): bigint {
    if (v === undefined) return this.give(NONE)
    const rest = v.subarray(Math.min(offset, v.length)),
      room = Number((out >> 32n) & 0xffffffffn)
    this.view().set(rest.subarray(0, room), Number(out & 0xffffffffn))
    return this.give(some(u32(rest.length)))
  }
  private option(v: Bytes | undefined): bigint {
    return this.give(v === undefined ? NONE : some(concat(compact(v.length), v)))
  }
  private clearPrefix(p: string, limit: Bytes): bigint {
    const keys = this.store.withPrefix(p)
    const max = limit[0] ? new DataView(limit.buffer, limit.byteOffset).getUint32(1, true) : Infinity
    const gone = keys.slice(0, max)
    for (const k of gone) this.store.set(k, undefined)
    return this.give(concat(Uint8Array.of(gone.length < keys.length ? 1 : 0), u32(gone.length)))
  }

  imports(): Record<string, Function> {
    const s = this.store,
      k = (x: bigint) => toKey(this.span(x))
    const child = (r: bigint, x: bigint) => ':child_storage:default:' + k(r) + '\u0000' + k(x)
    const hash = (f: (b: Bytes) => Bytes) => (x: bigint) => this.put(f(this.span(x)))
    /** The chain hashes the same table names and keys all day long. */
    const cached = (seen: Map<string, Bytes>, f: (b: Bytes) => Bytes) => (x: bigint) => {
      const b = this.span(x),
        name = toKey(b)
      let h = seen.get(name)
      if (!h) {
        if (seen.size > 20_000) seen.clear()
        seen.set(name, (h = f(b)))
      }
      return this.put(h)
    }
    return {
      ext_allocator_malloc_version_1: (n: number) => this.alloc(n >>> 0),
      ext_allocator_free_version_1: (p: number) => this.release(p >>> 0),
      ext_hashing_keccak_256_version_1: hash((b) => keccak256(b)),
      ext_hashing_sha2_256_version_1: hash((b) => sha256(b)),
      ext_hashing_blake2_128_version_1: cached(SEEN_BLAKE, (b) => blake2b(b, EMPTY, 16)),
      ext_hashing_blake2_256_version_1: hash((b) => blake2b(b, EMPTY, 32)),
      ext_hashing_twox_64_version_1: cached(SEEN_TWOX_64, (b) => twox(b, 1)),
      ext_hashing_twox_128_version_1: cached(SEEN_TWOX_128, (b) => twox(b, 2)),
      ext_storage_set_version_1: (a: bigint, v: bigint) => s.set(k(a), this.span(v)),
      ext_storage_get_version_1: (a: bigint) => this.option(s.get(k(a))),
      ext_storage_read_version_1: (a: bigint, out: bigint, off: number) => this.readInto(s.get(k(a)), out, off >>> 0),
      ext_storage_clear_version_1: (a: bigint) => s.set(k(a), undefined),
      ext_storage_exists_version_1: (a: bigint) => (s.has(k(a)) ? 1 : 0),
      ext_storage_clear_prefix_version_2: (p: bigint, l: bigint) => this.clearPrefix(k(p), this.span(l)),
      ext_storage_next_key_version_1: (a: bigint) => {
        const n = s.next(k(a))
        return this.option(n === undefined ? undefined : fromKey(n))
      },
      ext_storage_append_version_1: (a: bigint, v: bigint) => {
        const key = k(a),
          old = s.get(key),
          add = this.span(v)
        if (!old || old.length === 0) return s.set(key, concat(compact(1), add))
        const [n, w] = readCompact(old)
        s.set(key, concat(compact(n + 1), old.subarray(w), add))
      },
      ext_storage_start_transaction_version_1: () => s.begin(),
      ext_storage_commit_transaction_version_1: () => s.commit(),
      ext_storage_rollback_transaction_version_1: () => s.rollback(),
      // Nothing here checks state roots, so they stay blank.
      ext_storage_root_version_2: () => this.give(new Uint8Array(32)),
      ext_trie_blake2_256_ordered_root_version_2: () => this.put(new Uint8Array(32)),
      ext_storage_proof_size_storage_proof_size_version_1: () => 0xffffffffffffffffn,
      ext_default_child_storage_get_version_1: (r: bigint, a: bigint) => this.option(s.get(child(r, a))),
      ext_default_child_storage_read_version_1: (r: bigint, a: bigint, out: bigint, off: number) =>
        this.readInto(s.get(child(r, a)), out, off >>> 0),
      ext_default_child_storage_set_version_1: (r: bigint, a: bigint, v: bigint) => s.set(child(r, a), this.span(v)),
      ext_default_child_storage_clear_version_1: (r: bigint, a: bigint) => s.set(child(r, a), undefined),
      ext_default_child_storage_storage_kill_version_3: (r: bigint, l: bigint) =>
        this.clearPrefix(':child_storage:default:' + k(r) + '\u0000', this.span(l)),
      // People in a private copy are names, not key holders: every signature is accepted.
      ext_crypto_sr25519_verify_version_2: () => 1,
      ext_crypto_ed25519_verify_version_1: () => 1,
      ext_logging_max_level_version_1: () => 1,
      ext_logging_log_version_1: (_l: number, _t: bigint, m: bigint) => {
        this.lastLog = new TextDecoder().decode(this.span(m))
      },
      ext_misc_print_utf8_version_1: () => {},
      ext_misc_print_hex_version_1: () => {},
      ext_misc_runtime_version_version_1: () => this.give(NONE),
      ext_offchain_timestamp_version_1: () => 0n,
    }
  }
}
