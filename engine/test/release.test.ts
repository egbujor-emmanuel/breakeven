/** The outside check: the team's own fix of 16 December (PR #3490) must show up between v507 and v508, and nothing may be invented between v602 and v603. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeWorld } from '../src/world.ts'
import fs from 'node:fs'
import { compare } from '../src/release.ts'
import { play, type List } from '../src/list.ts'
import { spec as load } from './kit.ts'

const idle: List = [['wait', 14]],
  swap: List = [
    ['Dave', 'subtensorModule.lockStake', '@Dave_hk', 2, 9000000000],
    ['wait', 2],
    ['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000],
    ['wait', 12],
  ]
const off = (r: ReturnType<typeof compare>, book: string) => r.books.find((b) => b.book === book)
test('v507 to v508: the subnet books go from wrong to exact', async () => {
  const [a, b] = [await load('v507'), await load('v508')],
    r = compare(makeWorld(a, true), a, b, idle)
  for (const net of ['subnet2', 'subnet3']) {
    const g = off(r, net)!
    assert.notEqual(g.before, 0n)
    assert.equal(g.after, 0n)
  }
})
test('v602 to v603: ordinary activity ends the same for everybody', async () => {
  const [a, b] = [await load('v602'), await load('v603')],
    w = makeWorld(a, true)
  for (const l of [idle, swap]) {
    const { accepted, ...r } = compare(w, a, b, l)
    assert.deepEqual(r, { outcome: 'both', why: null, changes: [], answers: [], books: [], refused: [] })
    assert.equal(accepted[0], accepted[1])
  }
})
test('an action only one release knows is reported as that, and its books are still checked', async () => {
  const [a, b] = [await load('v507'), await load('v508')],
    l: List = [
      ['Ferdie', 'lending.openShortWithRootStake', 2, 300000000, 200000000000, 0, '@Alice_hk'],
      ['wait', 1],
    ],
    r = compare(makeWorld(a, true), a, b, l)
  assert.equal(r.outcome, 'new action')
  assert.match(r.why!, /no action called lending.openShortWithRootStake/)
  assert.deepEqual(r.books, [])
  assert.equal(compare(makeWorld(b, true), b, a, l).outcome, 'removed action')
})
test('the public collection really exercises the chain: every list gets something done, and at least nine actions in ten are accepted', async () => {
  const b = await load('v603'),
    w = makeWorld(b, true),
    lists = JSON.parse(fs.readFileSync(new URL('../../corpus/lists.json', import.meta.url), 'utf8')) as {
      name: string
      list: List
    }[]
  let yes = 0,
    all = 0
  for (const { name, list } of lists) {
    const told = play(w.fork(), list),
      ok = told.filter((t) => t.answer === 'ok').length
    assert.ok(ok > 0, `${name}: ${told.map((t) => t.answer)}`)
    yes += ok
    all += told.length
  }
  assert.ok(yes / all >= 0.9, `${yes} of ${all}`)
})
