/** The public collection: every sound list the chain has opened, up to a limit. A mistake it already catches pays nobody.
 *  It is worked out from the chain alone, one round after another, so a validator that joins late or misses a round ends up with the same one as everybody else. */
import { createHash } from 'node:crypto'
import type { List } from '../../engine/src/list.ts'
import { keep } from '../../engine/src/round.ts'
import { closeTime, openRound } from './clock.ts'
import { gather, type Gathered } from './gather.ts'
import { whole, type Net } from './net.ts'
import { inspect } from './referee.ts'
import { isOpening, isSealing, sealOf, withReports, type Fixed, type Report } from './reports.ts'
import { alone, Fatal, spare, Team } from './sandbox.ts'
import type { Code } from './watch.ts'

/** A list, and the miner and round it came from. The lists a subnet starts with have neither. */
export interface Known {
  list: List
  by: string | null
  round: number | null
}
/** `round`: the last round whose lists are in it. */
export interface Collection {
  round: number
  lists: Known[]
  /** Seals of finds in the real code that nobody can read yet, and the finds that were opened and paid. */
  reports: Report[]
  fixed: Fixed[]
}
/** Replaying the collection must stay far shorter than a round. */
export const MOST = 200

export const digest = (c: Collection): string =>
  createHash('sha256')
    .update(
      JSON.stringify([
        c.round,
        c.lists.map((k) => [k.list, k.by, k.round]),
        c.reports.map((r) => [r.seal, r.by, r.round]),
        c.fixed.map((f) => [f.list, f.by, f.reported, f.round, f.version]),
      ]),
    )
    .digest('hex')

/** How a subnet begins: the lists in corpus/, and no rounds yet. */
export async function beginning(net: Net, netuid: number, corpus: readonly List[]): Promise<Collection> {
  const opened = whole(await net.get('subtensorModule', 'networkRegisteredAt', netuid))
  return {
    round: openRound(await net.madeAt(opened)) - 1,
    lists: corpus.map((list) => ({ list, by: null, round: null })),
    reports: [],
    fixed: [],
  }
}

/** Did somebody open a seal this round whose list broke the real code then and no longer does? The oldest seal is paid, once for each version that fixes something.
 *  The seal must be older than the fix: whoever waits for the release and reads what changed has found nothing. */
export async function prove(c: Collection, g: Gathered, code: CodeOf, seconds: number): Promise<Fixed | null> {
  const round = c.round + 1,
    opened = g.entries
      .flatMap((e) =>
        e.lists
          .filter(isOpening)
          .slice(0, 1)
          .flatMap((o) => {
            const seal = sealOf(o.found, o.salt, e.hotkey),
              report = c.reports.find((r) => r.seal === seal && r.by === e.hotkey)
            return report ? [{ e, list: o.found, report }] : []
          }),
      )
      .sort((a, b) => a.report.round - b.report.round || a.e.index - b.e.index)
  if (!opened.length) return null
  const now = await code(round)
  if (c.fixed.some((f) => f.version === now.version)) return null
  for (const { e, list, report } of opened) {
    if (now.built === null || closeTime(report.round) >= now.built) continue
    const then = await code(report.round)
    if (then.version === now.version) continue
    const real = await alone(now.file, seconds, 'fixed', { old: then.file, new: now.file, list }).catch((x) => {
      if (x instanceof Fatal) return false
      throw x
    })
    if (real) return { by: e.hotkey, reported: report.round, round, version: now.version, list }
  }
  return null
}

/** One round further. Every sound list joins, paid or not: once the chain has opened a list, anybody could send it again and be paid for somebody else's work.
 *  Past the limit, the lists that together reach the most of the code stay, then the newest. */
export async function grow(
  team: Team,
  c: Collection,
  g: Gathered,
  found: Fixed | null,
  most = MOST,
): Promise<Collection> {
  const round = c.round + 1,
    seen = new Set(c.lists.map((k) => JSON.stringify(k.list))),
    sent = [...g.entries].sort((a, b) => a.index - b.index),
    looks = await Promise.all(sent.map((e) => inspect(team, e.lists))),
    fresh = sent.flatMap((e, i) =>
      looks[i]!.flatMap((look) => {
        if (!('list' in look)) return []
        const text = JSON.stringify(look.list)
        if (seen.has(text)) return []
        seen.add(text)
        return [{ known: { list: look.list, by: e.hotkey, round }, felt: look.felt }]
      }),
    ),
    all = [...c.lists, ...fresh.map((f) => f.known)]
  const next = {
    round,
    reports: withReports(
      c.reports,
      sent.flatMap((e) => e.lists.filter(isSealing).map((s) => ({ seal: s.report, by: e.hotkey, round }))),
    ),
    fixed: found ? [...c.fixed, found] : c.fixed,
  }
  if (all.length <= most) return { ...next, lists: all }
  const old = await Promise.all(c.lists.map((k) => team.ask('felt', { list: k.list }))),
    reach = [...old, ...fresh.map((f) => f.felt)].map((f) => new Set(f))
  return { ...next, lists: keep(reach, most).map((i) => all[i]!) }
}

/** The code that ran on the main network when a round closed. */
export type CodeOf = (round: number) => Promise<Code>
export interface CatchUp {
  net: Net
  netuid: number
  /** The last round to take in. */
  to: number
  code: CodeOf
  seconds: number
  players?: number
  /** Called after every round, so a stop half way loses nothing. */
  each?: (c: Collection) => void
}
/** Takes in every round the collection has not seen yet, straight from the chain. */
export async function catchUp(from: Collection, o: CatchUp): Promise<Collection> {
  let now = from,
    team: Team | null = null,
    playing = ''
  try {
    while (now.round < o.to) {
      const g = await gather(o.net, o.netuid, now.round + 1)
      if (!g) throw new Error(`round ${now.round + 1} cannot be read yet`)
      if (g.entries.length) {
        const { file } = await o.code(now.round + 1)
        if (!team || playing !== file) {
          team?.stop()
          team = new Team(o.players ?? spare(), file, o.seconds)
          playing = file
          await team.open()
        }
        now = await grow(team, now, g, await prove(now, g, o.code, o.seconds))
      } else now = { ...now, round: now.round + 1 }
      o.each?.(now)
    }
    return now
  } finally {
    team?.stop()
  }
}
