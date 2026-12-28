import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { MAX_LISTS, locked, pack, unpack } from '../src/entry.ts'
import { closes, closeTime, openRound, STEP } from '../src/clock.ts'
import { opensAt } from '../src/epoch.ts'
import { toWeights } from '../src/weights.ts'
import type { List } from '../../engine/src/list.ts'
const lists = (
    JSON.parse(fs.readFileSync(new URL('../../corpus/lists.json', import.meta.url), 'utf8')) as { list: List }[]
  ).map((x) => x.list),
  me = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
  you = '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty'
const twelve = lists.slice(0, 12),
  boxes = pack(twelve, 77, me),
  refuses = (n: string, f: () => unknown, why: RegExp) => test('refuses ' + n, () => assert.throws(f, why))

test('twelve real lists fit and come back unchanged', () => {
  assert.deepEqual(unpack(boxes, 77, me), twelve)
  assert.ok(boxes.length <= 3)
  const l = locked(twelve, 77, me, closes(77))
  assert.ok(l.every((x) => (x.length - 2) / 2 <= 1024) && l.reduce((a, x) => a + (x.length - 2) / 2, 0) <= 3100)
})
refuses("a copy of somebody else's entry", () => unpack(boxes, 77, you), /somebody else/)
refuses('an entry from another round', () => unpack(boxes, 78, me), /another round/)
refuses('a missing box', () => unpack(boxes.slice(0, -1), 77, me), /missing|wrong number/)
refuses('no boxes', () => unpack([], 77, me), /wrong number/)
refuses(
  'too many lists',
  () =>
    pack(
      Array.from({ length: MAX_LISTS + 1 }, () => lists[0]!),
      1,
      me,
    ),
  /1 to 12/,
)
refuses(
  'a small box that unpacks into something enormous',
  () => {
    const bomb = deflateRawSync(Buffer.alloc(5_000_000, 32)),
      h = boxes[0]!.subarray(0, 14)
    const one = Buffer.from(h)
    one[5] = 1
    unpack([Buffer.concat([one, bomb])], 77, me)
  },
  /far too large/,
)
const boxed = (text: string) => {
    const body = deflateRawSync(Buffer.from(text)),
      one = Buffer.from(boxes[0]!.subarray(0, 14))
    one[5] = 1
    assert.ok(body.length < 200)
    return unpack([Buffer.concat([one, body])], 77, me)
  },
  open = '['.repeat(20_000),
  shut = ']'.repeat(20_000)
refuses('thousands of lists inside lists', () => boxed(open + shut), /too deep/)
refuses(
  'thousands of lists hidden behind brackets inside a word',
  () => boxed(`["${shut}",${open}${shut}]`),
  /too deep/,
)
refuses('the same behind an escaped quote', () => boxed(`["\\"${shut}\\\\",${open}${shut}]`), /too deep/)
test('brackets inside a word are only words', () => assert.deepEqual(boxed(`["${open}"]`), [open]))
refuses(
  'noise',
  () => {
    const one = Buffer.from(boxes[0]!.subarray(0, 14))
    one[5] = 1
    unpack([Buffer.concat([one, Buffer.from('not squeezed')])], 77, me)
  },
  /cannot be|not a list/,
)

test('a round opens the moment the one before it closes', () => {
  const t = closeTime(1000)
  assert.equal(openRound(t - 1), 1000)
  assert.equal(openRound(t + 1), 1001)
  assert.equal(closeTime(1001) - t, STEP * 3)
})

const e = (lastEpochBlock: number, pendingEpochAt: number, tempo: number, sinceLastStep: number, block: number) => ({
  lastEpochBlock,
  pendingEpochAt,
  epochIndex: 0,
  tempo,
  sinceLastStep,
  block,
})
test("the chain team's own schedule vectors", () => {
  assert.throws(() => opensAt(e(10, 0, 0, 0, 10), 1), /no epochs/)
  assert.equal(opensAt(e(10, 0, 50, 0, 10), 1), 60)
  assert.equal(opensAt(e(80, 95, 20, 0, 91), 1), 95)
  assert.equal(opensAt(e(100, 0, 50, 50, 120), 1), 171)
})
test('what nobody earned goes to the owner key and is burned', () => {
  assert.deepEqual(
    toWeights(
      new Map([
        [5, 0.25],
        [2, 0.25],
      ]),
      0,
    ),
    { uids: [0, 2, 5], values: [65535, 32768, 32768] },
  )
  assert.deepEqual(toWeights(new Map(), 0), { uids: [0], values: [65535] })
  assert.deepEqual(toWeights(new Map([[3, 1]]), 0), { uids: [3], values: [65535] })
})
test('an owner who also mines cannot pay itself', () =>
  assert.deepEqual(
    toWeights(
      new Map([
        [0, 0.5],
        [1, 0.5],
      ]),
      0,
    ),
    { uids: [0, 1], values: [65535, 65535] },
  ))
refuses(
  'shares above everything',
  () =>
    toWeights(
      new Map([
        [1, 0.7],
        [2, 0.6],
      ]),
      0,
    ),
  /more than everything/,
)
refuses('a share that is not a number', () => toWeights(new Map([[1, NaN]]), 0), /bad share/)
