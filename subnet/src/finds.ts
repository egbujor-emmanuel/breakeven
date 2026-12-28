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
}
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
  if (chain.fixed.some((f) => f.version === live.version)) return out // this version has paid already
  for (const f of finds)
    if (onChain(f) && f.version !== live.version && (await isFixed(f))) {
      out.push({ found: f.list, salt: f.salt })
      break
    }
  return out
}
