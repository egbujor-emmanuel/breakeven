/** Which code runs on Bittensor right now, and is a newer official release waiting to be signed? Read-only. */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { unpack } from '../../engine/src/cli.ts'

export const MAIN = 'https://entrypoint-finney.opentensor.ai:443',
  RELEASES = 'https://github.com/RaoFoundation/subtensor/releases'
const CODE = '0x3a636f6465',
  BIG = 16 << 20,
  sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
export interface Code {
  name: string
  version: number
  sha256: string
  file: string
}

async function fetched(url: string, seconds: number, init: RequestInit = {}): Promise<Uint8Array> {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(seconds * 1000) })
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`)
  const b = new Uint8Array(await r.arrayBuffer())
  if (b.length > BIG) throw new Error('far larger than any release')
  return b
}
const json = async (url: string, seconds: number, init?: RequestInit): Promise<any> =>
  JSON.parse(new TextDecoder().decode(await fetched(url, seconds, init)))
async function ask(url: string, method: string, params: unknown[] = []): Promise<any> {
  const r = await json(url, 90, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  if (r.error) throw new Error(`${method}: ${r.error.message}`)
  return r.result
}
function keep(dir: string, name: string, version: number, raw: Uint8Array): Code {
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `${name}.wasm`),
    part = file + '.part'
  fs.writeFileSync(part, unpack(raw))
  fs.renameSync(part, file)
  return { name, version, sha256: sha(raw), file }
}

/** The code the network runs, straight from the chain's own state. */
export async function liveCode(dir: string, url = MAIN): Promise<Code> {
  const { specVersion } = await ask(url, 'state_getRuntimeVersion'),
    have = path.join(dir, `v${specVersion}.json`)
  if (fs.existsSync(have)) return JSON.parse(fs.readFileSync(have, 'utf8'))
  const code = keep(
    dir,
    `v${specVersion}`,
    specVersion,
    new Uint8Array(Buffer.from(String(await ask(url, 'state_getStorage', [CODE])).slice(2), 'hex')),
  )
  fs.writeFileSync(have, JSON.stringify(code))
  return code
}
/** The newest official release, checked against the team's own published fingerprint. */
export async function newest(dir: string, base = `${RELEASES}/latest/download`): Promise<Code> {
  const [digest, pending] = await Promise.all([
      json(`${base}/subtensor-digest.json`, 40),
      json(`${base}/pending-release.json`, 40),
    ]),
    version = Number(pending.expected_spec_version),
    want = String(digest.sha256).replace(/^0x/, ''),
    have = path.join(dir, `release-v${version}.json`)
  if (!Number.isSafeInteger(version)) throw new Error('the release does not say which version it is')
  if (fs.existsSync(have)) {
    const c = JSON.parse(fs.readFileSync(have, 'utf8')) as Code
    if (c.sha256 === want) return c
  }
  const raw = await fetched(`${base}/subtensor.wasm`, 240),
    got = sha(raw)
  if (got !== want)
    throw new Error(
      `the download does not match the team's fingerprint (${got.slice(0, 12)} instead of ${want.slice(0, 12)})`,
    )
  const code = keep(dir, `release-v${version}`, version, raw)
  fs.writeFileSync(have, JSON.stringify(code))
  return code
}
/** A release that is out but not running yet: the moment our answer is for. */
export async function waiting(dir: string): Promise<{ live: Code; next: Code | null }> {
  const live = await liveCode(dir),
    next = await newest(dir)
  return { live, next: next.version > live.version ? next : null }
}
