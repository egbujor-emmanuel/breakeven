/** Two release files in, one page out. The command people use is `npm run compare`, which plays the lists in locked-down players (subnet/src/compare.ts). */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { zstdDecompressSync } from 'node:zlib'
import { Runtime } from './runtime.ts'
import { Spec } from './chain.ts'
import { makeWorld } from './world.ts'
import { page, report, type Named, type Side } from './report.ts'

const PACKED = '52bc537646db8e05',
  MAX = 64 << 20
/** The chain stores its code squeezed; releases ship it the same way. Both forms are accepted. */
export const unpack = (b: Uint8Array): Uint8Array =>
  Buffer.from(b.subarray(0, 8)).toString('hex') === PACKED
    ? new Uint8Array(zstdDecompressSync(b.subarray(8), { maxOutputLength: MAX }))
    : b
async function open(file: string): Promise<{ spec: Spec; side: Side }> {
  const raw = new Uint8Array(fs.readFileSync(file)),
    code = unpack(raw),
    spec = await Spec.load(Runtime.limited(code))
  return {
    spec,
    side: {
      name: path.basename(file).replace(/\.wasm$/, ''),
      version: Number((spec.api.consts.system!.version as any).specVersion),
      sha256: createHash('sha256').update(raw).digest('hex'),
    },
  }
}
export async function check(oldFile: string, newFile: string, lists: Named[]) {
  const t = performance.now(),
    a = await open(oldFile),
    b = await open(newFile),
    r = report(makeWorld(a.spec, true), a.spec, b.spec, lists)
  return { r, text: page(r, a.side, b.side, (performance.now() - t) / 1000, b.spec) }
}
