import { test } from 'node:test'
import assert from 'node:assert/strict'
import { order, score, seal, type Entry, type Play, keep } from '../src/round.ts'
import type { List } from '../src/list.ts'

/** A list here is just the places it catches (as waits), so the paying rules can be tested without a chain. */
const l = (...p: number[]): List => p.map((x) => ['wait', x] as const),
  has = (x: List, p: number) => x.some((s) => s[1] === p)
const by = (catches: (x: List, p: number) => boolean): Play => ({
    reaches: has,
    first: async (ls, p) => ls.findIndex((x) => catches(x, p)),
  }),
  play = by(has),
  o = { seed: 'aa', places: 50, quota: 10, tries: 50 }
const e = (miner: number, block: number, ...lists: List[]): Entry => ({ miner, block, index: 0, lists })
const all = Array.from({ length: 50 }, (_, i) => i)

test('the order visits every place once and depends only on the random number', () => {
  assert.deepEqual(
    [...order('aa', 500)].sort((a, b) => a - b),
    Array.from({ length: 500 }, (_, i) => i),
  )
  assert.deepEqual([...order('aa', 500)], [...order('aa', 500)])
  assert.notDeepEqual([...order('aa', 500)], [...order('ab', 500)])
})
test('no place is favoured', () => {
  const n = new Array(10).fill(0)
  for (let i = 0; i < 5000; i++) n[order(`s${i}`, 10).next().value as number]++
  assert.ok(
    n.every((x) => x > 400 && x < 600),
    n.join(),
  )
})
test('a bug pays once, to whoever committed first', async () => {
  const r = await score([e(7, 20, l(...all)), e(3, 10, l(...all))], [], play, o)
  assert.deepEqual([...r.shares], [[3, 1]])
  assert.equal(r.burned, 0)
})
test('a copycat who commits later earns nothing', async () =>
  assert.equal((await score([e(1, 10, l(...all)), e(2, 11, l(...all))], [], play, o)).shares.get(2), undefined))
test('splitting one entry over many identities earns no more than sending it once', async () => {
  const whole = await score([e(1, 10, l(...all))], [], play, o),
    split = await score(
      Array.from({ length: 5 }, (_, i) => e(10 + i, 10 + i, l(...all))),
      [],
      play,
      o,
    )
  assert.equal(
    [...split.shares.values()].reduce((a, b) => a + b, 0),
    [...whole.shares.values()].reduce((a, b) => a + b, 0),
  )
})
test('resending old public lists earns nothing', async () => {
  const r = await score([e(1, 10, l(...all))], [l(...all)], play, o)
  assert.equal(r.shares.size, 0)
  assert.equal(r.burned, 1)
})
test('only the part the public collection misses is paid', async () => {
  const r = await score([e(1, 10, l(...all))], [l(...all.slice(0, 45))], play, o)
  assert.equal(r.paid.length, 5)
  assert.ok(r.paid.every((p) => p.place >= 45))
  assert.equal(r.shares.get(1), 0.5)
})
test('half the bugs go where the public collection has never been', async () => {
  const known = [l(...all.slice(0, 47))],
    blind = by((x, p) => has(x, p) && !known.includes(x)),
    r = await score([e(1, 10, l(...all))], known, blind, o)
  assert.equal(r.paid.filter((p) => p.place >= 47).length, 3)
  assert.equal(r.paid.length, 10)
  assert.equal(new Set(r.paid.map((p) => p.place)).size, 10)
})
test('a bug that is reached but missed burns its share once the tries run out', async () => {
  const r = await score(
    [e(1, 10, l(...all))],
    [],
    by((x, p) => has(x, p) && p % 2 === 0),
    { ...o, tries: 10 },
  )
  assert.ok(r.missed.length > 0)
  assert.equal(r.paid.length + r.missed.length, 10)
  assert.ok(Math.abs(r.burned - r.missed.length / 10) < 1e-12)
})
test('a round keeps hiding bugs until enough are caught, and half the tries are kept for new ground', async () => {
  const even = by((x, p) => has(x, p) && p % 2 === 0),
    r = await score([e(1, 10, l(...all))], [], even, o)
  assert.equal(r.paid.length, 10)
  assert.equal(r.burned, 0)
  assert.ok(r.missed.length > 0)
  const known = [l(...all.slice(0, 25))],
    none = await score(
      [e(1, 10, l(...all))],
      known,
      by(() => false),
      { ...o, tries: 20 },
    )
  assert.equal(none.missed.length, 20)
  assert.ok(none.missed.slice(0, 10).every((p) => p >= 25))
})
test('asking the miners before the collection changes no payment, and asks the collection far less', async () => {
  // The rule as it reads: a mistake pays the first miner to catch it, unless the collection catches it. Checked here the long way round.
  let asked = 0
  for (let n = 0; n < 40; n++) {
    const some = (from: number) => all.filter((p) => (p * 7 + n * 13 + from) % 5 < 2),
      known = [0, 1, 2, 3].map((i) => l(...some(i * 3))),
      entries = [1, 2, 3].map((m) => e(m, 10 + m, l(...some(m)), l(...some(m + 7)))),
      sees = (x: List, p: number) => has(x, p) && (p + n) % 3 > 0,
      counted: Play = {
        reaches: has,
        first: async (lists, p) => {
          if (lists.some((x) => known.includes(x))) asked++
          return lists.findIndex((x) => sees(x, p))
        },
      },
      r = await score(entries, known, counted, { ...o, seed: `n${n}` })
    for (const p of r.paid) {
      assert.ok(!known.some((x) => sees(x, p.place)))
      assert.equal(p.miner, entries.find((x) => x.lists.some((y) => sees(y, p.place)))!.miner)
    }
    for (const p of r.known) assert.ok(known.some((x) => sees(x, p)))
    for (const p of r.missed) assert.ok(!entries.some((x) => x.lists.some((y) => sees(y, p))))
    asked -= r.paid.length + r.known.length
  }
  assert.ok(asked <= 0, 'the collection was asked about a mistake no miner caught')
})
test('no entries burns the whole round', async () => assert.equal((await score([], [], play, o)).burned, 1))
test('changing one number in a list changes the seal', () =>
  assert.notEqual(seal([l(1, 2)], 's'), seal([l(1, 3)], 's')))
test('the same list with a different salt has a different seal', () =>
  assert.notEqual(seal([l(1)], 'a'), seal([l(1)], 'b')))
test('a full collection keeps the lists that together reach the most, then the newest', () => {
  const S = (...n: number[]) => new Set(n),
    reach = [S(1), S(1, 2, 3), S(4), S(2, 3), S(1, 4), S(3)]
  assert.deepEqual(keep(reach, 6), [0, 1, 2, 3, 4, 5])
  assert.deepEqual(keep(reach, 2), [1, 2])
  assert.deepEqual(keep(reach, 4), [1, 2, 4, 5])
  const got = new Set(keep(reach, 2).flatMap((i) => [...reach[i]!]))
  assert.deepEqual([...got].sort(), [1, 2, 3, 4], 'nothing the full collection reached is lost')
})
