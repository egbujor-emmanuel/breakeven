import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pickBest, search } from '../src/search.ts'
import { makeWorld } from '../../engine/src/world.ts'
import { Hideout } from '../../engine/src/planted.ts'
import type { List } from '../../engine/src/list.ts'
import { spec as load, wasm } from '../../engine/test/kit.ts'
const l = (n: number): List => [['wait', n]]
test('picks the lists that add the most, and drops the ones that add nothing', () => assert.deepEqual(pickBest([{ list: l(1), fresh: new Set([1, 2]) }, { list: l(2), fresh: new Set([1, 2, 3]) }, { list: l(3), fresh: new Set([4]) }], 12), [l(2), l(3)]))
test('finds lists that reach further than the public collection', async () => {
  const spec = await load('v603'), world = makeWorld(spec, true), hide = new Hideout(spec, wasm('v603')), known: List[] = [[['Eve', 'subtensorModule.removeStake', '@Eve_hk', 2, 3000000000], ['wait', 7]]]
  const { send } = search({ spec, world, hide, known, seeds: [], menu: /Stake/, seed: 5, seconds: 12 }), old = hide.felt(world, known[0]!); assert.ok(send.length > 0); assert.ok(send.every((x) => [...hide.felt(world, x)].some((p) => !old.has(p))))
})
