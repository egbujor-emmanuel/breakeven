/** Downloads official releases and checks each against the team's published fingerprint.  node engine/src/get.ts v600 v601 [--to folder] */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { unpack } from './cli.ts'
/** Everything the tests, the saved reports and the site use. */
export const NEEDED = ['v491', 'v507', 'v508', 'v600', 'v601', 'v602', 'v603'] as const
const FROM = 'https://github.com/RaoFoundation/subtensor/releases/download',
  BIG = 16 << 20,
  SECONDS = 240
const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex')
async function fetched(url: string): Promise<Uint8Array> {
  const r = await fetch(url, { signal: AbortSignal.timeout(SECONDS * 1000) })
  if (!r.ok) throw new Error(`${url} answered ${r.status}`)
  const b = new Uint8Array(await r.arrayBuffer())
  if (b.length > BIG) throw new Error(`${url} is far larger than any release`)
  return b
}
export async function get(version: string, dir: string, from = FROM): Promise<'already here' | 'downloaded'> {
  if (!/^v\d{1,5}$/.test(version)) throw new Error(`${version.slice(0, 20)} is not a release name such as v603`)
  const file = path.join(dir, `${version}.wasm`)
  if (fs.existsSync(file)) return 'already here'
  const want = String(
      JSON.parse(new TextDecoder().decode(await fetched(`${from}/${version}/subtensor-digest.json`))).sha256,
    ).replace(/^0x/, ''),
    raw = await fetched(`${from}/${version}/subtensor.wasm`)
  if (sha(raw) !== want) throw new Error(`${version} does not match the team's fingerprint, so it was not saved`)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(file + '.part', unpack(raw))
  fs.renameSync(file + '.part', file)
  return 'downloaded'
}
if (import.meta.main) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { to: { type: 'string' } } }),
    dir = values.to ?? fileURLToPath(new URL('../../runtimes', import.meta.url))
  for (const v of positionals.length ? positionals : NEEDED) console.log(v, await get(v, dir))
}
