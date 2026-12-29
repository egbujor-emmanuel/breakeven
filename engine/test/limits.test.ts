/** Nobody can make a validator work forever: not with a list, and not through a hidden bug that sends the chain in circles. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { makeWorld } from '../src/world.ts'
import { judge, onReal, PATIENCE } from '../src/judge.ts'
import { LOOP_LIMIT } from '../src/runtime.ts'
import { lengthOf, play, type List } from '../src/list.ts'
import { compare } from '../src/release.ts'
import { Hideout } from '../src/planted.ts'
import { BUDGET, TURNS } from '../../subnet/src/entry.ts'
import { spec as load, wasm } from './kit.ts'
const spec = await load('v603'),
  world = makeWorld(spec, true),
  lists = (
    JSON.parse(fs.readFileSync(new URL('../../corpus/lists.json', import.meta.url), 'utf8')) as { list: List }[]
  ).map((x) => x.list)
test('ordinary lists use a small part of the limit', () => {
  const most = Math.max(
    ...lists.map((l) => {
      const c = world.fork()
      let top = 0,
        last = 0
      play(c, l, () => {
        top = Math.max(top, c.work.used - last)
        last = c.work.used
      })
      return top
    }),
  )
  assert.ok(most * 5 < LOOP_LIMIT, `${most} turns in one block`)
})
test('an entry of ordinary lists stays far below what one entry may make the chain work', () => {
  const heaviest = Math.max(...lists.map((l) => onReal(world, l).work / lengthOf(l)))
  assert.ok(heaviest * BUDGET * 4 < TURNS, `${Math.round(heaviest)} turns a block`)
})
test('the same list always takes exactly the same work', () =>
  assert.equal(onReal(world, lists[0]!).work, onReal(world, lists[0]!).work))
test('a copy that needs far more work than the real code is stopped and counts as caught', () => {
  const real = onReal(world, lists[0]!),
    v = judge(world, lists[0]!, spec, { ...real, work: real.work / PATIENCE / 2 })
  assert.equal(v.why, 'stopped')
})
test('the real code never runs into its own patience', () => {
  for (const l of lists.slice(0, 5)) assert.equal(judge(world, l, spec, onReal(world, l)).why, null)
})
test('comparing against a copy that never finishes ends as a stopped chain, not a hung page', () => {
  const r = compare(world, spec, spec, [['wait', 3]], 0.5)
  assert.equal(r.outcome, 'halts new')
  assert.match(r.why!, /never finished/)
  assert.equal(compare(world, spec, spec, [['wait', 3]], 5).outcome, 'both')
})
/** Found on 28 December 2026 by a practising miner: at this place the slip makes the price search go round forever. */
const CIRCLES: { place: number; list: List } = {
  place: 9666,
  list: [
    ['Ferdie', 'lending.openShortWithRootStake', 2, 300000000, 200000000000, 0, '@Alice_hk'],
    ['wait', 14],
    ['Ferdie', 'lending.closeShort', 2, 900000000000],
    ['wait', 7],
    ['Eve', 'subtensorModule.addStakeLimit', '@Eve_hk', 3, '4169003', '24560000000004', true],
    ['wait', 7],
  ],
}
test('a hidden mistake that sends the chain in circles is stopped and counts as caught', () => {
  const hide = new Hideout(spec, wasm('v603')),
    v = judge(world, CIRCLES.list, hide.planted(CIRCLES.place), onReal(world, CIRCLES.list))
  assert.equal(v.why, 'stopped')
  assert.ok(v.ms < 30_000, `${v.ms} ms`)
})
test('the copies that follow a list count their work exactly as the real code does', () => {
  const hide = new Hideout(spec, wasm('v603')),
    real = onReal(world, lists[0]!).work
  for (const copy of hide.copies()) {
    const c = world.fork(copy)
    play(c, lists[0]!)
    assert.equal(c.work.used, real)
  }
})
