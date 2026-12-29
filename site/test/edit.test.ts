/** What a visitor meets when they change the list by hand: it stays playable, and a refusal is explained. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spec as load } from '../../engine/test/kit.ts'
import { makeWorld } from '../../engine/src/world.ts'
import { compare } from '../../engine/src/release.ts'
import { checkList, play, type List, type Step } from '../../engine/src/list.ts'
import { FORMS, newPerson } from '../src/forms.ts'
import { refusal } from '../src/refusals.ts'
import { explain } from '../src/explain.ts'
import { PAIRS } from '../src/protocol.ts'

const loan: List = [['Dave', 'lending.openLong', 2, 12e9, 30e9, '@Dave_hk'], ['wait', 8], ['Dave', 'lending.closeLong', 2], ['wait', 7]]
const s = await load('v603'), world = makeWorld(s, true), run = (l: List) => compare(world, s, s, l)
test('changing the person changes the rest of their story, and the list still plays', () => {
  const eve = newPerson(loan, 0, 'Eve'); assert.deepEqual(eve, [['Eve', 'lending.openLong', 2, 12e9, 30e9, '@Eve_hk'], ['wait', 8], ['Eve', 'lending.closeLong', 2], ['wait', 7]])
  assert.deepEqual(run(eve).refused, []); assert.equal(loan[0]![0], 'Dave', 'the old list is untouched')
})
test('red ink marks only the side that does not add up', () => {
  const books = [{ book: 'subnet2', before: '-151', after: '0' }], r = { ...run([['wait', 1]]), books, changes: [], ms: 0 }, row = (b: typeof books) => explain({ ...r, books: b }, PAIRS[2]!).lines.find((l) => l.label === 'Subnet 2 coins')!.out
  assert.deepEqual(row(books), [true, false]); assert.deepEqual(row([{ book: 'subnet2', before: '0', after: '-30' }]), [false, true])
})
test('only that person, and only from that step on', () => {
  const l: List = [['Dave', 'balances.transferKeepAlive', '@Eve', 1e9], ['Eve', 'lending.closeLong', 2], ['Dave', 'lending.closeLong', 2]]
  assert.deepEqual(newPerson(l, 2, 'Bob').map((x) => x[0]), ['Dave', 'Eve', 'Bob']); assert.deepEqual(newPerson(l, 0, 'Bob').map((x) => x[0]), ['Bob', 'Eve', 'Bob'])
})
test('a refused action is named and explained on the page', () => {
  const r = run([['Eve', 'lending.openLong', 2, 12e9, 30e9, '@Dave_hk'], ['wait', 7]]); assert.deepEqual(r.refused, [{ step: 0, why: 'lending.InsufficientStake' }])
  const told = explain({ ...r, books: [], changes: [], ms: 0 }, PAIRS[0]!, r.refused.map((x) => refusal(['Eve', 'lending.openLong', 2, 12e9, 30e9, '@Dave_hk'], x))); assert.match(told.next, /^Step 1 was refused: Eve does not have that many coins with Dave\./)
})
test('every refusal an edit on the page can cause has its own plain words', () => {
  const missing = new Set<string>()
  for (const who of ['Dave', 'Ferdie']) for (const [action, f] of Object.entries(FORMS)) for (const scale of [0, 1e-6, 5, 1e6]) {
    const step = [who, action, ...f.start.map((x) => (typeof x === 'number' && x > 1e6 ? Math.min(Number.MAX_SAFE_INTEGER, Math.round(x * scale)) : typeof x === 'string' && x.endsWith('_hk') ? `@${who}_hk` : x))] as unknown as Step
    const c = world.fork(s); c.block() // One copy is enough here: a comparison would play the same code twice.
    for (const x of play(c, checkList(s, [step, ['wait', 7]])).filter((t) => t.answer !== 'ok').map((t) => ({ step: t.step, why: t.answer }))) if (refusal(step, x).includes('the chain says')) missing.add(x.why)
  }
  assert.deepEqual([...missing], [])
})
