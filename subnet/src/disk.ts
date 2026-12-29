/** Where things are kept on this computer. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { List } from '../../engine/src/list.ts'
import type { Collection } from './collection.ts'

export const ROOT = fileURLToPath(new URL('../..', import.meta.url)),
  CODE = path.join(ROOT, 'runtimes'),
  /** Lists that break the real chain code. Never published, never committed, shut to the players. */
  PRIVATE = path.join(ROOT, 'private')
export const folder = (netuid: number): string => path.join(ROOT, 'data', String(netuid))

export const say = (...a: unknown[]): void => console.log(new Date().toLocaleTimeString('en-GB'), ...a)
export const read = <T>(file: string, or: T): T =>
  fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as T) : or
/** Written next door first, so a crash never leaves half a file. */
export function save(file: string, value: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const part = `${file}.${process.pid}.part`
  fs.writeFileSync(part, JSON.stringify(value, null, 1))
  fs.renameSync(part, file)
}

export const listsIn = (file: string): List[] =>
  (JSON.parse(fs.readFileSync(file, 'utf8')) as (List | { list: List })[]).map((x) => ('list' in x ? x.list : x))
/** The lists every subnet starts with. */
export const corpus = (): List[] => listsIn(path.join(ROOT, 'corpus/lists.json'))

/** The collection as it stood after each of the last rounds. */
const collections = (netuid: number, fromStart = false): string =>
    path.join(folder(netuid), fromStart ? 'collections-from-start' : 'collections'),
  KEPT = 10
/** Two copies come with the code: after the last recorded round, and two rounds before it. The chain opens a vote up to two rounds late, so the newest round that can be checked is often played on the older one. */
const SHIPPED = ['corpus/collection.json', 'corpus/collection-before.json']
/** The newest copy of the public collection that is not past `round`: this computer's own, or one that comes with the code. Null if there is none.
 *  `fromStart`: only what this computer worked out from the chain since the subnet's first day. */
export function newestCollection(netuid: number, round = Infinity, fromStart = false): Collection | null {
  const dir = collections(netuid, fromStart),
    own = fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => Number(/^(\d+)\.json$/.exec(f)?.[1] ?? NaN)) : [],
    best = Math.max(-1, ...own.filter((r) => r <= round)),
    shipped = fromStart
      ? undefined
      : SHIPPED.map((f) => read<(Collection & { netuid: number }) | null>(path.join(ROOT, f), null))
          .filter((c) => c?.netuid === netuid && c.round <= round && c.round > best)
          .sort((a, b) => b!.round - a!.round)[0]
  if (shipped) {
    const { netuid: _, ...collection } = shipped
    return collection
  }
  return best < 0 ? null : read<Collection | null>(path.join(dir, `${best}.json`), null)
}
export function keepCollection(netuid: number, c: Collection, fromStart = false): void {
  const dir = collections(netuid, fromStart)
  save(path.join(dir, `${c.round}.json`), c)
  fs.rmSync(path.join(dir, `${c.round - KEPT}.json`), { force: true })
}

/** The last round this computer sent an entry for. A miner that starts again must not swap a good entry for what a shorter search finds. */
const sentFile = (netuid: number, hotkey: string): string => path.join(folder(netuid), 'sent', `${hotkey}.json`)
export const sentFor = (netuid: number, hotkey: string): number =>
  read<{ round: number }>(sentFile(netuid, hotkey), { round: -1 }).round
export const keepSent = (netuid: number, hotkey: string, round: number): void =>
  save(sentFile(netuid, hotkey), { round })
