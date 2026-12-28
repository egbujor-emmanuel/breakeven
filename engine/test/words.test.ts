/** The plain words must describe what the chain does. Checked against real wallets, not against our own reading of the fields. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeWorld } from '../src/world.ts'
import { play, type List } from '../src/list.ts'
import { purses } from '../src/release.ts'
import { coins, sayStep } from '../src/words.ts'
import { spec as load } from './kit.ts'
const world = makeWorld(await load('v603'), true)
const moved = (l: List, purse: string): string => { const c = world.fork(); assert.deepEqual(play(c, l).map((t) => t.answer), ['ok']); return coins((purses(c).get(purse) ?? 0n) - (purses(world).get(purse) ?? 0n)) }
test('a short: what is put down is what leaves the wallet', () => {
  const s = ['Eve', 'lending.openShort', 2, 300000000, 200000000000, 0] as const
  assert.equal(sayStep(s), "Eve borrows 0.3 of subnet 2's coins to sell, putting down 200 TAO"); assert.match(moved([s], 'Eve|coins'), /^-200\.000/); assert.equal(moved([s], 'Eve|short on subnet 2, q'), '0.3')
})
test('a long: the coins put down leave the stake, the borrowed TAO arrives', () => {
  const s = ['Dave', 'lending.openLong', 2, 12000000000, 30000000000, '@Dave_hk'] as const
  assert.equal(sayStep(s), 'Dave borrows 12 TAO on subnet 2, putting down 30 of its coins'); assert.equal(moved([s], 'Dave|stake on subnet 2 with Dave_hk'), '-30'); assert.match(moved([s], 'Dave|coins'), /^11\.999/)
})
test('a short on root stake leaves the wallet alone', () => {
  const s = ['Ferdie', 'lending.openShortWithRootStake', 2, 300000000, 200000000000, 0, '@Alice_hk'] as const
  assert.match(sayStep(s), /borrows 0\.3 .* putting down 200 of root stake/); assert.match(moved([s], 'Ferdie|coins'), /^-0\.00/)
})
