/** The shortcut validators rely on: if a hidden bug never changes a number during a list, playing the list on it must change nothing. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeWorld } from '../src/world.ts'
import { Hideout } from '../src/planted.ts'
import { judge, onReal } from '../src/judge.ts'
import { rng } from '../src/random.ts'
import type { List } from '../src/list.ts'
import { spec as load, wasm } from './kit.ts'

const spec = await load('v603'),
  world = makeWorld(spec),
  hide = new Hideout(spec, wasm('v603'))
const list: List = [
  ['Eve', 'subtensorModule.removeStake', '@Eve_hk', 2, 3000000000],
  ['Dave', 'subtensorModule.swapStakeLimit', '@Dave_hk', 2, 3, 20000000000, 1, true],
  ['wait', 7],
]
const { seen } = hide.footprints(world, list),
  felt = hide.felt(world, list)
test('a place can only be felt if the list walked over it', () =>
  assert.deepEqual(
    [...felt].filter((x) => !seen.has(x)),
    [],
  ))
test('some places are walked over without ever mattering', () => assert.ok(felt.size > 0 && felt.size < seen.size))
test('equal-or-different slips always matter', () =>
  assert.deepEqual(
    [...seen].filter((x) => /became (equal|different)/.test(hide.sites[x]!.kind) && !felt.has(x)),
    [],
  ))
test('bugs that are never felt are never caught', () => {
  const quiet = [...seen].filter((x) => !felt.has(x)),
    r = rng(7),
    real = onReal(world, list)
  for (let i = 0; i < 12; i++) {
    const id = quiet[r(quiet.length)]!
    assert.equal(judge(world, list, hide.planted(id), real).why, null, `place ${id}`)
  }
})
