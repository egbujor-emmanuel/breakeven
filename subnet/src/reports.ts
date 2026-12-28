/** A list that breaks the real code is worth the most and is the most dangerous, so nobody sends it as an ordinary entry: the chain would open it to everybody.
 *  The miner locks in only its seal, and tells the Bittensor team in private. Once a release with the fix runs, the miner opens the seal and is paid.
 *  Telling the team is the only way to earn it, and nobody has to be trusted: every validator plays the list on the code that ran then and on the code that runs now. */
import { createHash } from 'node:crypto'
import type { List } from '../../engine/src/list.ts'

/** Goes into an entry beside the ordinary lists. */
export interface Sealing {
  report: string
}
export interface Opening {
  found: List
  salt: string
}
/** A seal the chain has shown, and when. */
export interface Report {
  seal: string
  by: string
  round: number
}
/** One paid find: which miner, which list, and the version that fixed it. */
export interface Fixed {
  by: string
  reported: number
  round: number
  version: number
  list: List
}
/** The author is part of the seal, so nobody else can open it. The salt keeps anybody from guessing a short list. */
export const sealOf = (list: List, salt: string, hotkey: string): string =>
  createHash('sha256')
    .update(JSON.stringify([hotkey, salt, list]))
    .digest('hex')

const only = (x: unknown, ...keys: string[]): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x) && Object.keys(x).sort().join() === keys.sort().join()
export const isSealing = (x: unknown): x is Sealing =>
  only(x, 'report') && typeof x.report === 'string' && /^[0-9a-f]{64}$/.test(x.report)
export const isOpening = (x: unknown): x is Opening =>
  only(x, 'found', 'salt') && Array.isArray(x.found) && typeof x.salt === 'string' && /^[0-9a-f]{32}$/.test(x.salt)
/** Neither is a list to play in the round. */
export const isNote = (x: unknown): boolean => isSealing(x) || isOpening(x)

/** Seals one miner can have waiting. The oldest go first. */
export const SEALS = 20
export function withReports(have: readonly Report[], sent: readonly Report[]): Report[] {
  const all = [...have]
  for (const r of sent) if (!all.some((x) => x.seal === r.seal && x.by === r.by)) all.push(r)
  return all.filter((r, i) => all.slice(i + 1).filter((x) => x.by === r.by).length < SEALS)
}
