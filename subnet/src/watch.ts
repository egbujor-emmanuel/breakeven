/** Which code runs on Bittensor right now, and is a newer official release waiting to be signed? Read-only. */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { blake2AsHex } from '@polkadot/util-crypto'
import { unpack } from '../../engine/src/cli.ts'
import { get, official, Unpublished } from '../../engine/src/get.ts'
import { blockAt } from './net.ts'

export const MAIN = 'https://entrypoint-finney.opentensor.ai:443',
  /** Remembers every block, so an old round can be worked out again. */
  ARCHIVE = 'https://archive.chain.opentensor.ai:443',
  RELEASES = 'https://github.com/RaoFoundation/subtensor/releases'
const API = 'https://api.github.com/repos/RaoFoundation/subtensor/releases?per_page=30'
/** Where every chain built with this kit keeps its code and its clock. */
const CODE = '0x3a636f6465',
  TIME = '0xf0c365c3cf59d671eb72da0e7a4113c49f1f0515f462cdcf84e0f1d6045dfcbb',
  BIG = 16 << 20,
  sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
export interface Code {
  name: string
  version: number
  sha256: string
  file: string
  /** When the team built it, in seconds; null for code that was never an official release. */
  built: number | null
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
/** Public nodes sometimes leave a question hanging. A small one is answered in a second or asked again. */
async function ask(url: string, method: string, params: unknown[] = [], seconds = 15, tries = 3): Promise<any> {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
  for (let left = tries; ; left--)
    try {
      const r = await json(url, seconds, { method: 'POST', headers: { 'content-type': 'application/json' }, body })
      if (r.error) throw new Error(r.error.message)
      return r.result
    } catch (e: any) {
      if (left <= 1) throw new Error(`${new URL(url).host}, ${method}: ${e.message}`)
    }
}
/** The code the network runs, or ran at an earlier block. The chain is only asked for its fingerprint: when that is the one the team published, the official release is the code.
 *  Only if it is not does the code itself come from the chain, which is slow. */
export async function liveCode(dir: string, url = MAIN, at?: string): Promise<Code> {
  const then = at ? [at] : [],
    [{ specVersion }, print] = await Promise.all([
      ask(url, 'state_getRuntimeVersion', then),
      ask(url, 'state_getStorageHash', [CODE, ...then]),
    ]),
    onChain = String(print).replace(/^0x/, ''),
    name = `v${specVersion}`,
    release = await official(name, dir).catch(() => null)
  if (release?.onChain === onChain) return released(name, dir)
  const file = path.join(dir, `${name}-${onChain.slice(0, 12)}.wasm`),
    about = file.replace(/wasm$/, 'json')
  if (fs.existsSync(about)) return { ...JSON.parse(fs.readFileSync(about, 'utf8')), file, built: null }
  const packed = String(await ask(url, 'state_getStorage', [CODE, ...then], 300)),
    raw = new Uint8Array(Buffer.from(packed.slice(2), 'hex')),
    code = { name: path.basename(file, '.wasm'), version: Number(specVersion), sha256: sha(raw) }
  if (blake2AsHex(raw, 256) !== `0x${onChain}`) throw new Error('the code the node sent is not the code the chain runs')
  fs.writeFileSync(file, unpack(raw))
  fs.writeFileSync(about, JSON.stringify(code))
  return { ...code, file, built: null }
}
async function released(name: string, dir: string): Promise<Code> {
  await get(name, dir)
  const { version, sha256, built } = await official(name, dir)
  return { name, version, sha256, built, file: path.join(dir, `${name}.wasm`) }
}
/** Every official release after one version, up to and including another, oldest first. */
export async function between(dir: string, after: number, upTo: number): Promise<Code[]> {
  const out: Code[] = []
  for (let v = after + 1; v <= upTo; v++)
    try {
      out.push(await released(`v${v}`, dir))
    } catch (e) {
      if (!(e instanceof Unpublished)) throw e // the team skips numbers; a bad connection must not look like that
    }
  return out
}
/** The code the main network ran at a given moment, so every validator plays a round on the same code, whenever it does so. */
export async function codeAt(dir: string, seconds: number, urls: readonly string[] = [ARCHIVE, MAIN]): Promise<Code> {
  const why: string[] = []
  for (const url of urls)
    try {
      const hashOf = (block: number) => ask(url, 'chain_getBlockHash', [block]),
        block = await blockAt(
          {
            head: async () => Number((await ask(url, 'chain_getHeader')).number),
            madeAt: async (b) => {
              const raw = Buffer.from(
                String(await ask(url, 'state_getStorage', [TIME, await hashOf(b)])).slice(2),
                'hex',
              )
              return Number(raw.readBigUInt64LE()) / 1000
            },
          },
          seconds,
        )
      if (block === null) throw new Error('the main network has not reached that moment yet')
      return await liveCode(dir, url, await hashOf(block))
    } catch (e: any) {
      why.push(e.message)
    }
  throw new Error(why.join('; '))
}

interface Release {
  tag_name: string
  published_at: string
  draft: boolean
  prerelease: boolean
}
const FEED = `${RELEASES}.atom`
/** What the team has published, and when. GitHub's list allows few questions an hour from one address, so its public feed is asked when the list does not answer. */
async function published(): Promise<{ name: string; at: number }[]> {
  try {
    return ((await json(API, 40)) as Release[])
      .filter((r) => !r.draft && !r.prerelease)
      .map((r) => ({ name: r.tag_name, at: Date.parse(r.published_at) / 1000 }))
  } catch {
    return fromFeed(new TextDecoder().decode(await fetched(FEED, 40)))
  }
}
export const fromFeed = (xml: string): { name: string; at: number }[] =>
  xml
    .split('<entry>')
    .slice(1)
    .flatMap((e) => {
      const name = /<id>[^<]*\/(v\d{1,5})<\/id>/.exec(e)?.[1],
        at = Date.parse(/<updated>([^<]+)<\/updated>/.exec(e)?.[1] ?? '') / 1000
      return name && Number.isFinite(at) ? [{ name, at }] : []
    })
/** The newest official release published by a given moment, checked against the team's own published fingerprint. */
export async function newest(dir: string, seconds = Date.now() / 1000): Promise<Code> {
  const out = (await published()).filter((r) => r.at <= seconds).sort((a, b) => b.at - a.at)[0]
  if (!out) throw new Error('GitHub lists no release that old')
  return released(out.name, dir)
}
/** A release that is out but not running yet: the moment our answer is for. Now, or as it stood at an earlier moment. */
export async function waiting(dir: string, seconds?: number): Promise<{ live: Code; next: Code | null }> {
  const live = seconds === undefined ? await liveCode(dir) : await codeAt(dir, seconds),
    next = await newest(dir, seconds)
  return { live, next: next.version > live.version ? next : null }
}
