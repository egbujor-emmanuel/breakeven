/** The outside check: the team's own fix of 16 December (PR #3490) must show up between v507 and v508, and nothing may be invented between v602 and v603. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeWorld } from '../src/world.ts'
import { compare } from '../src/release.ts'
import type { List } from '../src/list.ts'
import { spec as load } from './kit.ts'

const idle: List = [['wait', 14]], swap: List = [['Dave', 'subtensorModule.lockStake', '@Dave_hk', 2, 9000000000], ['wait', 2], ['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000], ['wait', 12]]
const off = (r: ReturnType<typeof compare>, book: string) => r.books.find((b) => b.book === book)
test('v507 to v508: the subnet books go from wrong to exact', async () => {
  const [a, b] = [await load('v507'), await load('v508')], r = compare(makeWorld(a, true), a, b, idle)
  for (const net of ['subnet2', 'subnet3']) { const g = off(r, net)!; assert.notEqual(g.before, 0n); assert.equal(g.after, 0n) }
})
test('v602 to v603: ordinary activity ends the same for everybody', async () => {
  const [a, b] = [await load('v602'), await load('v603')], w = makeWorld(a, true)
  for (const l of [idle, swap]) assert.deepEqual(compare(w, a, b, l), { changes: [], answers: [], books: [], stopped: null })
})
test('an action the old release does not know is reported, not hidden', async () => {
  const [a, b] = [await load('v507'), await load('v508')]
  assert.match(compare(makeWorld(a, true), a, b, [['Eve', 'lending.closeBuyLongV2', 2, 1]]).stopped!, /not possible on the old release/)
})
