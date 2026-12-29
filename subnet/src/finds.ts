/** A miner's own finds in the real code. Each is kept in the private folder, sealed into the next entry, and opened once a release has fixed it. */
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import type { List } from '../../engine/src/list.ts'
import type { Collection } from './collection.ts'
import { PRIVATE, read, save } from './disk.ts'
import { sealOf, type Opening, type Report, type Sealing } from './reports.ts'
import type { Code } from './watch.ts'

export interface Find {
  list: List
  salt: string
  /** The version it breaks, and the file with that code. */
  version: number
  file: string
  /** Entries it has been opened in. Another seal on the same release may be older, so it is not sent for ever. */
  opened?: number
}
const OPENINGS = 3
const fileOf = (hotkey: string): string => path.join(PRIVATE, `finds-${hotkey}.json`)
export const findsOf = (hotkey: string): Find[] => read<Find[]>(fileOf(hotkey), [])
/** Adds new finds to the private file. Returns how many were new. */
export function keepFinds(hotkey: string, lists: readonly List[], code: Code): number {
  const have = findsOf(hotkey),
    known = new Set(have.map((f) => JSON.stringify(f.list))),
    fresh = lists.filter((l) => !known.has(JSON.stringify(l)))
  if (!fresh.length) return 0
  const now = fresh.map((list) => ({
    list,
    salt: randomBytes(16).toString('hex'),
    version: code.version,
    file: code.file,
  }))
  save(fileOf(hotkey), [...have, ...now])
  return fresh.length
}
/** What to put in the next entry: a seal for every find the chain has not seen yet, or the opening of one that a release has fixed.
 *  `isFixed` plays the list on both versions. Until it says yes, the list never leaves this computer. */
export async function notes(
  hotkey: string,
  finds: readonly Find[],
  chain: Pick<Collection, 'reports' | 'fixed'>,
  live: Code,
  isFixed: (f: Find) => Promise<boolean>,
): Promise<(Sealing | Opening)[]> {
  const seal = (f: Find) => sealOf(f.list, f.salt, hotkey),
    onChain = (f: Find) => chain.reports.some((r: Report) => r.seal === seal(f) && r.by === hotkey),
    out: (Sealing | Opening)[] = finds.filter((f) => !onChain(f)).map((f) => ({ report: seal(f) }))
  const paid = new Set(chain.fixed.map((f) => JSON.stringify(f.list)))
  for (const f of finds)
    if (!paid.has(JSON.stringify(f.list)) && (f.opened ?? 0) < OPENINGS && onChain(f) && f.version !== live.version && (await isFixed(f))) {
      out.push({ found: f.list, salt: f.salt })
      break
    }
  return out
}
/** Remembers which finds the last entry opened. */
export function keepOpened(hotkey: string, sent: readonly (Sealing | Opening)[]): void {
  const salts = new Set(sent.flatMap((n) => ('salt' in n ? [n.salt] : [])))
  if (salts.size)
    save(
      fileOf(hotkey),
      findsOf(hotkey).map((f) => (salts.has(f.salt) ? { ...f, opened: (f.opened ?? 0) + 1 } : f)),
    )
}
