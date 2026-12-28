/** Every storage default and constant of the released code, straight from the code itself. */
import fs from 'node:fs'
import { Runtime } from '../engine/src/runtime.ts'
import { Spec } from '../engine/src/chain.ts'
const spec = await Spec.load(
    Runtime.limited(new Uint8Array(fs.readFileSync(new URL('../runtimes/v603.wasm', import.meta.url)))),
  ),
  out: Record<string, unknown> = {}
for (const p of (spec.reg.metadata as any).pallets) {
  const pallet = String(p.name)
  if (p.storage.isSome)
    for (const i of p.storage.unwrap().items) {
      const t = i.type.isPlain ? i.type.asPlain : i.type.asMap.value
      let v: unknown
      try {
        v = (spec.reg.createType(spec.reg.createLookupType(t) as any, i.fallback.toU8a(true)) as any).toHuman()
      } catch {
        v = i.fallback.toHex()
      }
      out[`${pallet}.${i.name}`] = v
    }
  for (const c of p.constants) {
    let v: unknown
    try {
      v = (spec.reg.createType(spec.reg.createLookupType(c.type) as any, c.value.toU8a(true)) as any).toHuman()
    } catch {
      v = c.value.toHex()
    }
    out[`${pallet}::${c.name}`] = v
  }
  if (p.calls.isSome)
    for (const v of (spec.reg.lookup.getSiType(p.calls.unwrap().type) as any).def.asVariant.variants)
      out[`${pallet}.${v.name}()`] = v.fields
        .map((f: any) => `${f.name}: ${f.typeName.isSome ? f.typeName.unwrap() : '?'}`)
        .join(', ')
  if (p.errors.isSome)
    for (const v of (spec.reg.lookup.getSiType(p.errors.unwrap().type) as any).def.asVariant.variants)
      out[`${pallet}!${v.name}`] = v.docs.map(String).join(' ')
}
fs.writeFileSync(process.argv[2]!, JSON.stringify(out, null, 1))
console.log(Object.keys(out).length)
