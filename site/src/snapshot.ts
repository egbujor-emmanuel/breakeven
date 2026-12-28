/** The practice network, saved to a small file so a visitor does not wait while it is built again. */
import { Chain, type Spec } from '../../engine/src/chain.ts'
import { Store, fromKey, toKey } from '../../engine/src/store.ts'
const HEAD = 16
export function pack(c: Chain): Uint8Array {
  const rows = [...c.store.entries()], size = rows.reduce((n, [k, v]) => n + 8 + k.length + v.length, HEAD), out = new Uint8Array(size), d = new DataView(out.buffer)
  d.setUint32(0, c.height, true); d.setUint32(4, rows.length, true); d.setFloat64(8, c.time, true)
  let at = HEAD; for (const [k, v] of rows) { d.setUint32(at, k.length, true); d.setUint32(at + 4, v.length, true); out.set(fromKey(k), at + 8); out.set(v, at + 8 + k.length); at += 8 + k.length + v.length }
  return out
}
export function unpack(spec: Spec, b: Uint8Array): Chain {
  const d = new DataView(b.buffer, b.byteOffset, b.length), rows = new Map<string, Uint8Array>()
  let at = HEAD; for (let n = d.getUint32(4, true); n > 0; n--) { const k = d.getUint32(at, true), v = d.getUint32(at + 4, true); at += 8; rows.set(toKey(b.subarray(at, at + k)), b.slice(at + k, at + k + v)); at += k + v }
  if (at !== b.length) throw new Error('The saved practice network is damaged. Reload the page.')
  const c = new Chain(spec, new Store(rows)); c.height = d.getUint32(0, true); c.time = d.getFloat64(8, true); return c
}
