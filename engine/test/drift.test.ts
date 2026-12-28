/** Release 507's books lost a little every block with nobody doing anything. Miners must be paid for mistakes, not for that. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fair, judge, standing } from '../src/judge.ts'
import type { Spec } from '../src/chain.ts'
import { callOf, type List } from '../src/list.ts'
import { makeWorld } from '../src/world.ts'
import { spec } from './kit.ts'

const lists = JSON.parse(fs.readFileSync(new URL('../../corpus/lists.json', import.meta.url), 'utf8')) as {
    name: string
    list: List
  }[],
  idle: List = [['wait', 14]]
/** Some of our lists use actions that release 507 did not have yet. */
const plays = (s: Spec, list: List) => {
  try {
    for (const step of list) if (step[0] !== 'wait') callOf(s, step)
    return true
  } catch {
    return false
  }
}

test('a release whose books drift by themselves does not turn every list into a find', async () => {
  const world = makeWorld(await spec('v507'), true)
  assert.ok(standing(world) > 0n)
  assert.equal(judge(world, idle).why, 'money', 'the drift is there')
  assert.equal(fair(world, idle).caught, false, 'and doing nothing earns nothing')
  const caught = lists.filter((l) => plays(world.spec, l.list) && fair(world, l.list).caught).map((l) => l.name)
  assert.deepEqual(caught, [])
})
test('the running release does not drift, so there the smallest unit counts', async () => {
  assert.equal(standing(makeWorld(await spec('v603'), true)), 0n)
})
