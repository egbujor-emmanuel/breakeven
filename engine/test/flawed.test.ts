/** A release with a bug hidden in it must never be reported as harmless. Bugs and lists come from the public contest. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeWorld } from '../src/world.ts'
import { Hideout } from '../src/planted.ts'
import { report } from '../src/report.ts'
import { spec as load, wasm } from './kit.ts'
const spec = await load('v603'),
  world = makeWorld(spec, true),
  hide = new Hideout(spec, wasm('v603'))
const lists = [
  {
    name: 'loan',
    list: [
      ['Eve', 'lending.openShort', 2, 300000000, 200000000000, 0],
      ['wait', 8],
      ['Eve', 'lending.closeShort', 2, 900000000000],
      ['wait', 7],
    ] as any,
  },
]
test('a flawed reward split throws the books off: ask first', () => {
  const r = report(world, spec, hide.planted(8525), lists)
  assert.equal(r.verdict, 'books off')
  assert.ok(r.broken.length)
})
test('the same code twice reports nothing', () => {
  const r = report(world, spec, spec.withCode(wasm('v603')), lists)
  assert.equal(r.verdict, 'same')
  assert.deepEqual([r.found, r.added, r.removed, r.broken], [[], [], [], []])
})
