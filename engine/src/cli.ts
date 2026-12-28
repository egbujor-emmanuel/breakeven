/** node src/cli.ts <old.wasm> <new.wasm> [--json file]   Exit code 0: books balance. 2: ask before signing. */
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
if (import.meta.main) {
  const [a, b, flag, out] = process.argv.slice(2)
  if (!a || !b) {
    console.error('usage: node src/cli.ts <old.wasm> <new.wasm> [--json file]')
    process.exit(1)
  }
  const lists = JSON.parse(fs.readFileSync(new URL('../../corpus/lists.json', import.meta.url), 'utf8')) as Named[],
    { r, text } = await check(a, b, lists)
  process.stdout.write(text)
  if (flag === '--json' && out)
    fs.writeFileSync(
      out,
      JSON.stringify(r, (_, v) => (typeof v === 'bigint' ? String(v) : v), 1),
    )
  process.exitCode = r.verdict === 'chain stops' || r.verdict === 'books off' ? 2 : 0
}
