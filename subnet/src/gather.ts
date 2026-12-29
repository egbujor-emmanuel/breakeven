/** Reads one finished round from the chain. The chain opened the entries; nobody handed us anything. */
import { createHash } from 'node:crypto'
import { closes, closeTime, newRules, QUIET, readTime } from './clock.ts'
import { HEAD, unpack } from './entry.ts'
import { realPulse } from './lock.ts'
import { blockAt, whole, type Net } from './net.ts'

export interface Sent {
  uid: number
  hotkey: string
  /** When it was sent, or the end of the quiet minutes if that is later. */
  block: number
  index: number
  lists: unknown[]
}
export interface Gathered {
  /** Empty when the random number was not on the chain in time. The entries stay shut, and the round pays nobody. */
  number: string
  signature: string
  /** The block everything below was read at. */
  read: number
  owner: number
  hotkeys: Map<number, string>
  entries: Sent[]
  void: { uid: number; why: string }[]
}
const sha = (s: string): string => createHash('sha256').update(s).digest('hex'),
  bytes = (h: string): Uint8Array => new Uint8Array(Buffer.from(h.replace(/^0x/, ''), 'hex'))

/** The public random number for a round, or null if the chain did not have it by then. */
async function pulse(net: Net, block: number, round: number): Promise<{ number: string; signature: string } | null> {
  const p = await net.was(block, 'drand', 'pulses', closes(round))
  if (!p || whole(p.round) !== closes(round)) return null
  if (!realPulse(closes(round), bytes(p.signature), bytes(p.randomness)))
    throw new Error(`random number ${closes(round)} on the chain was not signed by drand`)
  return { number: String(p.randomness).slice(2), signature: String(p.signature).slice(2) }
}
/** Everybody's opened entry for one round, read from the chain at one fixed block. The chain opened them; nobody handed us anything.
 *  Null while that block does not exist yet. Asked today or in a month, the answer is the same. */
export async function gather(net: Net, netuid: number, round: number): Promise<Gathered | null> {
  const read = await blockAt(net, readTime(round))
  if (read === null) return null
  const then = (section: string, item: string, ...keys: unknown[]) => net.was(read, section, item, ...keys)
  const p = await pulse(net, read, round),
    soonest = newRules(netuid, round) ? await blockAt(net, closeTime(round - 1) + QUIET) : null
  const n = whole(await then('subtensorModule', 'subnetworkN', netuid)),
    ownerKey = await then('subtensorModule', 'subnetOwnerHotkey', netuid),
    out: Gathered = { number: p?.number ?? '', signature: p?.signature ?? '', read, owner: -1, hotkeys: new Map(), entries: [], void: [] }
  const seats = await Promise.all(
    Array.from({ length: n }, async (_, uid) => {
      const hotkey = String(await then('subtensorModule', 'keys', netuid, uid)),
        opened = ((await then('commitments', 'revealedCommitments', netuid, hotkey)) ?? []) as [string, number][],
        boxes = opened.map(([h]) => bytes(h)).filter((b) => b.length > HEAD && Buffer.from(b).readUInt32LE(0) === round)
      if (!p || !boxes.length) return { uid, hotkey, sent: null }
      const block = whole(await then('commitments', 'lastCommitment', netuid, hotkey))
      return { uid, hotkey, sent: { boxes, block, late: (await net.madeAt(block)) >= closeTime(round) } }
    }),
  )
  for (const { uid, hotkey, sent } of seats) {
    out.hotkeys.set(uid, hotkey)
    if (hotkey === ownerKey) out.owner = uid
    if (!sent) continue
    try {
      if (sent.late) throw new Error('sent after the round closed')
      out.entries.push({ uid, hotkey, block: Math.max(sent.block, soonest ?? 0), index: 0, lists: unpack(sent.boxes, round, hotkey) })
    } catch (e: any) {
      out.void.push({ uid, why: String(e.message).slice(0, 200) })
    }
  }
  // Two entries in the same block: the public random number decides who counts as first.
  const tie = (e: Sent) => sha(`${out.number}/${e.hotkey}`)
  ;[...out.entries]
    .sort((a, b) => a.block - b.block || (tie(a) < tie(b) ? -1 : 1))
    .forEach((e, i) => {
      e.index = i
    })
  return out
}
