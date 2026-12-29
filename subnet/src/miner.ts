/** Sends lists for the open round: checks them, plays them on the real code first, locks them, puts them on the chain. No server, no open port. */
import type { Spec } from '../../engine/src/chain.ts'
import type { Chain } from '../../engine/src/chain.ts'
import { callOf, checkList, lengthOf, type List } from '../../engine/src/list.ts'
import { fair } from '../../engine/src/judge.ts'
import { closes, closeTime, openRound, QUIET, STEP } from './clock.ts'
import { BUDGET, locked, MAX_LISTS } from './entry.ts'
import type { Net } from './net.ts'
import type { Opening, Sealing } from './reports.ts'

/** Lists that already break the real code must never go out as an ordinary entry: they are worth far more, and they are dangerous. */
export function sortOut(
  spec: Spec,
  world: Chain,
  lists: readonly unknown[],
): { send: List[]; jackpot: List[]; bad: string[] } {
  const out = { send: [] as List[], jackpot: [] as List[], bad: [] as string[] }
  for (const raw of lists)
    try {
      const l = checkList(spec, raw)
      for (const s of l) if (s[0] !== 'wait') callOf(spec, s)
      ;(fair(world, l, spec).caught ? out.jackpot : out.send).push(l)
    } catch (e: any) {
      out.bad.push(String(e.message))
    }
  return out
}
/** The first lists that fit in one entry. The rest would be thrown out by validators anyway. */
export function fits(lists: readonly List[], room = MAX_LISTS): List[] {
  let left = BUDGET
  const out: List[] = []
  for (const l of lists.slice(0, room)) {
    if (lengthOf(l) > left) break
    left -= lengthOf(l)
    out.push(l)
  }
  return out
}
/** Sending again replaces the entry but also gives up its place in the queue. The first minutes of a round are left free so validators can read the last one. */
export async function sendEntry(
  net: Net,
  netuid: number,
  hotkey: string,
  lists: readonly List[],
  now = Date.now() / 1000,
  notes: readonly (Sealing | Opening)[] = [],
): Promise<{ round: number; answer: string; bytes: number; notes: readonly (Sealing | Opening)[] }> {
  const round = openRound(now),
    left = closeTime(round) - now
  if (left > STEP * 3 - QUIET)
    throw new Error(`wait ${Math.ceil(left - (STEP * 3 - QUIET))} seconds: validators are still reading the last round`)
  if (left < LATEST) throw new Error('too close to the end of this round; wait for the next one')
  const about = notes.slice(0, MAX_LISTS),
    boxes = locked([...about, ...fits(lists, MAX_LISTS - about.length)], round, hotkey, closes(round)),
    fields = boxes.map((encrypted) => ({ TimelockEncrypted: { encrypted, revealRound: closes(round) } }))
  return {
    round,
    notes: about,
    bytes: boxes.reduce((n, b) => n + (b.length - 2) / 2, 0),
    answer: await net.send('commitments', 'setCommitment', netuid, { fields }),
  }
}
const LATEST = 60
