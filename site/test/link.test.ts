/** A result can be sent to somebody as a link, and a link can only ever hold a plain list. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FORMS, newStep } from '../src/forms.ts'
import { fromLink, toLink, type Place } from '../src/link.ts'
import type { List } from '../../engine/src/list.ts'
import pool from '../src/bugs.json' with { type: 'json' }

const loan: List = [['Dave', 'lending.openLong', 2, 12e9, 30e9, '@Dave_hk'], ['wait', 8], ['Dave', 'lending.closeLong', 2]]
const raw = (list: unknown, on = '600-601', rest = '') => fromLink(`#on=${on}${rest}&list=${encodeURIComponent(typeof list === 'string' ? list : JSON.stringify(list))}`, 5)

test('a link opens the same list on the same releases', () => {
  for (const place of [{ pair: '600-601', which: 0, list: loan }, { pair: 'hidden', which: 3, list: loan }] satisfies Place[]) assert.deepEqual(fromLink(toLink(place), 5), place)
})
test('every action the page offers, and every list it starts with, survives the trip', () => {
  const lists: List[] = [...Object.keys(FORMS).map((a): List => [newStep(a)]), ...(pool as unknown as { list: List }[]).map((x) => x.list)]
  for (const list of lists) assert.deepEqual(fromLink(toLink({ pair: 'hidden', which: 0, list }), 1)?.list, list)
})
test('anything that is not a plain list is refused', () => {
  const step = loan[0]!, bad: unknown[] = ['', '{', 'null', [], {}, [[]], [['wait', 0]], [['wait', 41]], [['wait', 1.5]], [['wait', 1, 2]], Array.from({ length: 61 }, () => ['wait', 1]), Array.from({ length: 4 }, () => ['wait', 40]),
    [['Mallory', ...step.slice(1)]], [['Dave', 'sudo.sudo', 1]], [['Dave', 'constructor']], [['Dave', 'balances.<b>', 1]], [['Dave', 'lending.other', { a: 1 }]], [['Dave', 'lending.other', '<b>']], [['Dave', 'lending.other', [[[[1]]]]]], [['Dave', 'lending.other', Array.from({ length: 17 }, () => 1)]], [['Dave', '__proto__', 2]], [step.slice(0, -1)], [[...step, 1]], [['Dave', 'lending.closeLong', 9]], [['Dave', 'lending.closeLong', { toString: 1 }]],
    [['Dave', 'balances.transferKeepAlive', '<img src=x>', 1]], [['Dave', 'balances.transferKeepAlive', '@Eve', -1]], [['Dave', 'balances.transferKeepAlive', '@Eve', '1e9']]]
  for (const b of bad) assert.equal(raw(b), null, JSON.stringify(b))
})
test('unknown releases, unknown mistakes and very long links are refused', () => {
  assert.equal(raw(loan, '1-2'), null); for (const h of ['', '&hidden=5', '&hidden=-1', '&hidden=x', '&hidden=1.5']) assert.equal(raw(loan, 'hidden', h), null, h)
  assert.ok(raw(loan, 'hidden', '&hidden=4')); assert.equal(fromLink(`#on=600-601&list=${'['.repeat(9000)}`, 5), null); assert.equal(fromLink('', 5), null); assert.equal(fromLink('#rounds', 5), null)
})
