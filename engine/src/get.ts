/** Downloads official releases and checks each against the team's published fingerprint.  node engine/src/get.ts v600 v601 [--to folder] */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { blake2AsHex } from '@polkadot/util-crypto'
import { unpack } from './cli.ts'
/** Everything the tests, the saved reports and the site use. */
export const NEEDED = ['v491', 'v507', 'v508', 'v600', 'v601', 'v602', 'v603'] as const
const FROM = 'https://github.com/RaoFoundation/subtensor/releases/download',
  BIG = 16 << 20,
  SECONDS = 240
const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex')
/** The team never published this: no such release, or one without a fingerprint. Not the same as a bad connection. */
export class Unpublished extends Error {}
async function fetched(url: string): Promise<Uint8Array> {
  const r = await fetch(url, { signal: AbortSignal.timeout(SECONDS * 1000) })
  if (r.status === 404) throw new Unpublished(`${url} does not exist`)
  if (!r.ok) throw new Error(`${url} answered ${r.status}`)
  const b = new Uint8Array(await r.arrayBuffer())
  if (b.length > BIG) throw new Error(`${url} is far larger than any release`)
  return b
}
/** What the team publishes about a release. `onChain`: the fingerprint the chain itself keeps of the code it runs. `unpacked`: of the file kept here. */
export interface Official {
  name: string
  version: number
  sha256: string
  unpacked: string | null
  onChain: string | null
  /** When the team built it, in seconds. */
  built: number | null
}
const bare = (h: unknown): string | null => (typeof h === 'string' ? h.replace(/^0x/, '').toLowerCase() : null)
/** Reads the team's fingerprints for a release. They never change, so they are kept after the first time. */
export async function official(name: string, dir: string, from = FROM): Promise<Official> {
  if (!/^v\d{1,5}$/.test(name)) throw new Error(`${name.slice(0, 20)} is not a release name such as v603`)
  const kept = path.join(dir, `${name}.digest.json`)
  if (fs.existsSync(kept)) return JSON.parse(fs.readFileSync(kept, 'utf8'))
  const d = JSON.parse(new TextDecoder().decode(await fetched(`${from}/${name}/subtensor-digest.json`))),
    files = d.runtimes ?? d.info?.runtimes,
    sha256 = bare(d.sha256)
  if (!sha256) throw new Unpublished(`${name} was published without a fingerprint`)
  const out: Official = {
    name,
    version: Number(name.slice(1)),
    sha256,
    unpacked: bare(files?.compact?.sha256),
    onChain: bare(files?.compressed?.blake2_256),
    built: Number.isFinite(Date.parse(d.tmsp)) ? Date.parse(d.tmsp) / 1000 : null,
  }
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(kept, JSON.stringify(out))
  return out
}
/** Puts a release in the folder. A copy that is already there is checked again when the team published its fingerprint. */
export async function get(name: string, dir: string, from = FROM): Promise<'already here' | 'downloaded'> {
  const want = await official(name, dir, from),
    file = path.join(dir, `${name}.wasm`)
  if (fs.existsSync(file) && (!want.unpacked || sha(fs.readFileSync(file)) === want.unpacked)) return 'already here'
  const raw = await fetched(`${from}/${name}/subtensor.wasm`)
  if (sha(raw) !== want.sha256 || (want.onChain && blake2AsHex(raw, 256) !== `0x${want.onChain}`))
    throw new Error(`${name} does not match the team's fingerprint, so it was not saved`)
  fs.writeFileSync(file + '.part', unpack(raw))
  fs.renameSync(file + '.part', file)
  return 'downloaded'
}
if (import.meta.main) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { to: { type: 'string' } } }),
    dir = values.to ?? fileURLToPath(new URL('../../runtimes', import.meta.url))
  for (const v of positionals.length ? positionals : NEEDED) console.log(v, await get(v, dir))
}
