/** Remembers where each list goes in one release, so a validator does not play the whole collection again every round just to find that out.
 *  The answer depends on the release and on our own engine, so both are part of the name it is kept under. */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { read, ROOT, save } from './disk.ts'

const FOLDER = path.join(ROOT, 'data', 'reach'),
  ENGINE = path.join(ROOT, 'engine', 'src'),
  RELEASES = 3
export interface Kept {
  get(list: string): number[] | undefined
  /** Keeps exactly these: what the collection no longer holds is forgotten. */
  keep(now: ReadonlyMap<string, number[]>): void
}
export function keptReach(code: string): Kept {
  const name = createHash('sha256').update(fs.readFileSync(code))
  for (const f of fs.readdirSync(ENGINE).sort()) name.update(f).update(fs.readFileSync(path.join(ENGINE, f)))
  const file = path.join(FOLDER, `${name.digest('hex').slice(0, 24)}.json`),
    have = read<Record<string, number[]>>(file, {})
  return {
    get: (list) => (Object.hasOwn(have, list) ? have[list] : undefined),
    keep: (now) => {
      if ([...now.keys()].every((l) => Object.hasOwn(have, l))) return
      save(file, Object.fromEntries(now))
      const old = fs
        .readdirSync(FOLDER)
        .filter((f) => f.endsWith('.json'))
        .map((f) => ({ f, at: fs.statSync(path.join(FOLDER, f)).mtimeMs }))
        .sort((a, b) => b.at - a.at)
      for (const { f } of old.slice(RELEASES)) fs.rmSync(path.join(FOLDER, f), { force: true })
    },
  }
}
