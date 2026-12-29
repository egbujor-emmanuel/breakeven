import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkList, play, LIMITS, BadList } from '../src/list.ts'
import { makeWorld } from '../src/world.ts'
import { spec as load } from './kit.ts'

const spec = await load('v603'),
  add = ['Eve', 'subtensorModule.addStake', '@Eve_hk', 2, 1000000007]
const refused: [string, unknown, RegExp][] = [
  ['a program instead of a list', 'while(true){}', /at least one step/],
  ['an empty list', [], /at least one step/],
  ['an action that does not exist', [['Eve', 'subtensorModule.steal', 1]], /no action called/],
  ['an action written as a list, which the plain words could not read', [['Eve', ['balances.transferAll'], '@Bob', false]], /no action called/],
  ['a built-in object name as an action', [['Eve', 'subtensorModule.constructor']], /no action called/],
  ['the admin key', [['Eve', 'sudo.sudo', null]], /no action called/],
  ['the admin person', [['Admin', 'balances.burn', 1, false]], /nobody here is called/],
  ['a stranger as receiver', [['Eve', 'balances.transferAllowDeath', '@Mallory', 1]], /nobody here is called/],
  ['a proxy that could hide another action', [['Eve', 'proxy.addProxy', '@Bob', 0, 0]], /actions inside actions/],
  ['a file path as a value', [['Eve', 'subtensorModule.addStake', '../../etc/passwd', 2, 1]], /text must be/],
  ['an object as a value', [['Eve', 'subtensorModule.addStake', { toU8a: 1 }, 2, 1]], /only numbers/],
  ['too few values', [['Eve', 'subtensorModule.addStake', '@Eve_hk', 2]], /takes 3 values/],
  ['a very long wait', [['wait', 1e6]], /wait takes/],
  ['a negative wait', [['wait', -1]], /wait takes/],
  ['too much waiting in total', Array.from({ length: 4 }, () => ['wait', 40]), /waits at most/],
  ['too many steps', Array.from({ length: LIMITS.steps + 1 }, () => add), /at most/],
  ['a fraction', [['Eve', 'subtensorModule.addStake', '@Eve_hk', 2, 1.5]], /whole/],
]
for (const [what, list, why] of refused)
  test(`refuses ${what}`, () => {
    assert.throws(
      () => checkList(spec, list),
      (e: Error) => e instanceof BadList && why.test(e.message),
    )
  })
test('accepts an ordinary list and the chain runs it', () => {
  const told = play(makeWorld(spec).fork(), checkList(spec, [add, ['wait', 2]]))
  assert.deepEqual(told, [{ step: 0, answer: 'ok' }])
})
