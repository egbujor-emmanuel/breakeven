/** An entry: up to 12 lists, squeezed, signed over to one miner and one round, and cut into the three locked boxes the chain allows. */
import { createHash } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { LIMITS } from '../../engine/src/list.ts'
import { lock, ROOM } from './lock.ts'

export const MAX_LISTS = 12,
  BOXES = 3
/** An honest entry nests six deep at most. Thousands of brackets inside each other would stop the programs that read it. */
const DEEPEST = 10
/** Brackets inside words do not count: they would hide the real ones. */
function depth(text: string): number {
  let now = 0,
    most = 0,
    word = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (word) {
      if (c === '\\') i++
      else if (c === '"') word = false
    } else if (c === '"') word = true
    else if (c === '[' || c === '{') most = Math.max(most, ++now)
    else if (c === ']' || c === '}') now--
  }
  return most
}
/** All the lists of an entry together. It keeps the work per miner the same however many lists they send, and rewards the short list. */
export const BUDGET = 240
/** And in loop turns of the real code: over four times what 240 of the heaviest ordinary blocks take, so only lists built to be slow reach it. */
export const TURNS = 24_000_000
export const HEAD = 14
const SPACE = ROOM - HEAD
/** Words every entry repeats. Both sides start from the same dictionary, so an entry only pays for what is new in it. Never change it: old entries need it. */
const WORDS = Buffer.from(
  '[["Alice","Bob","Charlie","Dave","Eve","Ferdie","@Bob","@Alice_h2","@Alice_hk","@Bob_hk","@Charlie_hk","@Dave_hk","@Ferdie_hk","@Eve_hk","balances.transferKeepAlive","crowdloan.create","crowdloan.contribute","crowdloan.finalize","lending.openShortWithRootStake","lending.openBuyLong","lending.closeBuyLongV2","lending.openLong","lending.closeLong","lending.openShort","lending.closeShort","subtensorModule.setChildren","subtensorModule.setWeights","subtensorModule.registerNetwork","subtensorModule.burnedRegister","subtensorModule.startCall","subtensorModule.swapHotkey","subtensorModule.claimRoot","subtensorModule.stakeIntoBasket","subtensorModule.redeemBasket","subtensorModule.unstakeAllAlpha","subtensorModule.unstakeAll","subtensorModule.lockStake","subtensorModule.moveLock","subtensorModule.addStakeBurn","subtensorModule.burnAlpha","subtensorModule.transferStake","subtensorModule.swapStakeLimit","subtensorModule.removeStakeFullLimit","subtensorModule.removeStake","subtensorModule.addStake",2,3,"000000000",null,true,false,0],["wait",7]],[["Eve","subtensorModule.',
)
/** Ties a box to its author, so a copied box is worthless to whoever copied it. */
const author = (hotkey: string): Buffer =>
  createHash('sha256')
    .update('breakeven/1/' + hotkey)
    .digest()
    .subarray(0, 8)

export function pack(lists: readonly unknown[], round: number, hotkey: string): Buffer[] {
  if (!lists.length || lists.length > MAX_LISTS) throw new Error(`an entry holds 1 to ${MAX_LISTS} lists`)
  const body = deflateRawSync(Buffer.from(JSON.stringify(lists)), { level: 9, dictionary: WORDS }),
    n = Math.ceil(body.length / SPACE)
  if (n > BOXES) throw new Error(`entry is ${body.length} bytes squeezed; the chain has room for ${BOXES * SPACE}`)
  return Array.from({ length: n }, (_, i) => {
    const h = Buffer.alloc(HEAD)
    h.writeUInt32LE(round, 0)
    h[4] = i
    h[5] = n
    author(hotkey).copy(h, 6)
    return Buffer.concat([h, body.subarray(i * SPACE, (i + 1) * SPACE)])
  })
}
/** Returns the raw lists, or the reason the entry is void. The lists still have to pass the engine's own check. */
export function unpack(boxes: readonly Uint8Array[], round: number, hotkey: string): unknown[] {
  const no = (m: string): never => {
      throw new Error(m)
    },
    me = author(hotkey),
    b = boxes.map((x) => Buffer.from(x))
  if (!b.length || b.length > BOXES) no('wrong number of boxes')
  b.forEach((x, i) => {
    if (x.length <= HEAD) no('empty box')
    if (x.readUInt32LE(0) !== round) no('made for another round')
    if (x[4] !== i || x[5] !== b.length) no('boxes missing or out of order')
    if (!x.subarray(6, HEAD).equals(me)) no('made by somebody else')
  })
  let text: string
  try {
    text = inflateRawSync(Buffer.concat(b.map((x) => x.subarray(HEAD))), {
      dictionary: WORDS,
      maxOutputLength: MAX_LISTS * (LIMITS.bytes + 2),
    }).toString('utf8')
  } catch {
    return no('cannot be unsqueezed, or far too large')
  }
  if (depth(text) > DEEPEST) return no('lists nested too deep')
  let lists: unknown
  try {
    lists = JSON.parse(text)
  } catch {
    return no('not a list')
  }
  if (!Array.isArray(lists) || !lists.length || lists.length > MAX_LISTS)
    return no(`an entry holds 1 to ${MAX_LISTS} lists`)
  return lists
}
export const locked = (lists: readonly unknown[], round: number, hotkey: string, number: number): string[] =>
  pack(lists, round, hotkey).map((b) => '0x' + lock(b, number).toString('hex'))
