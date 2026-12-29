/** The plain words must describe what the chain does. Checked against real wallets, not against our own reading of the fields. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeWorld } from '../src/world.ts'
import { play, type List } from '../src/list.ts'
import { purses } from '../src/release.ts'
import { coins, sayStep } from '../src/words.ts'
import { spec as load } from './kit.ts'
const world = makeWorld(await load('v603'), true)
const moved = (l: List, purse: string): string => {
  const c = world.fork()
  assert.deepEqual(
    play(c, l).map((t) => t.answer),
    ['ok'],
  )
  return coins((purses(c).get(purse) ?? 0n) - (purses(world).get(purse) ?? 0n))
}
test('a short: what is put down is what leaves the wallet', () => {
  const s = ['Eve', 'lending.openShort', 2, 300000000, 200000000000, 0] as const
  assert.equal(sayStep(s), "Eve borrows 0.3 of subnet 2's coins to sell, putting down 200 TAO")
  assert.match(moved([s], 'Eve|coins'), /^-200\.000/)
  assert.equal(moved([s], 'Eve|short on subnet 2, q'), '0.3')
})
test('a long: the coins put down leave the stake, the borrowed TAO arrives', () => {
  const s = ['Dave', 'lending.openLong', 2, 12000000000, 30000000000, '@Dave_hk'] as const
  assert.equal(sayStep(s), 'Dave borrows 12 TAO on subnet 2, putting down 30 of its coins')
  assert.equal(moved([s], 'Dave|stake on subnet 2 with Dave_hk'), '-30')
  assert.match(moved([s], 'Dave|coins'), /^11\.999/)
})
test('a short on root stake leaves the wallet alone', () => {
  const s = ['Ferdie', 'lending.openShortWithRootStake', 2, 300000000, 200000000000, 0, '@Alice_hk'] as const
  assert.match(sayStep(s), /borrows 0\.3 .* putting down 200 of root stake/)
  assert.match(moved([s], 'Ferdie|coins'), /^-0\.00/)
})
test('stake moved: from whom, to whom and where', () => {
  const s = ['Dave', 'subtensorModule.moveStake', '@Dave_hk', '@Eve_hk', 2, 3, '5000000000'] as const
  assert.equal(sayStep(s), 'Dave moves 5 from Dave on subnet 2 to Eve on subnet 3')
  assert.equal(moved([s], 'Dave|stake on subnet 2 with Dave_hk'), '-5')
  assert.match(moved([s], 'Dave|stake on subnet 3 with Eve_hk'), /^48\./)
})
test('everything to the root network leaves nothing on the other subnets', () => {
  const s = ['Dave', 'subtensorModule.unstakeAllAlpha', '@Dave_hk'] as const,
    c = world.fork()
  play(c, [s])
  assert.equal(sayStep(s), 'Dave moves everything with Dave from every subnet to the root network')
  assert.deepEqual(
    [...purses(c)].filter(([k, n]) => n && /^Dave\|stake on subnet [1-9]\d* with Dave_hk/.test(k)),
    [],
  )
})
test('odd values never stop the page: they are shown as the chain names them', () => {
  const odd = [
    ['Dave', 'balances.transferAllowDeath', '@Bob', '@Alice'],
    ['Dave', ['lending.openBuyLong'], 2, 12000000000, 30000000000, '@Dave_hk', 0],
    ['Dave', 'subtensorModule.addStake'],
    ['Dave', 'nothing'],
    ['Dave', null, [[null]]],
  ] as any[]
  for (const s of odd) assert.match(sayStep(s), /^Dave: /)
})
test('a price limit is the most paid, and nothing happens above it', () => {
  const s = ['Dave', 'subtensorModule.addStakeLimit', '@Dave_hk', 2, '5000000000', '1', true] as const
  assert.equal(sayStep(s), 'Dave stakes up to 5 TAO on subnet 2 with Dave, at a price of 0.000000001 or less')
  assert.deepEqual(
    play(world.fork(), [s]).map((t) => t.answer),
    ['swap.PriceLimitExceeded'],
  )
})
test('a swapped key: the stake moves to the new key, or stays when asked to', () => {
  const with_ = (keep: boolean) => ['Dave', 'subtensorModule.swapHotkeyV2', '@Dave_hk', '@Dave_h2', null, keep] as const
  assert.equal(sayStep(with_(false)), 'Dave swaps the key Dave_hk for Dave_h2 on every subnet')
  assert.equal(moved([with_(false)], 'Dave|stake on subnet 2 with Dave_hk')[0], '-')
  assert.equal(
    sayStep(with_(true)),
    'Dave swaps the key Dave_hk for Dave_h2 on every subnet, leaving the stake where it is',
  )
  assert.equal(moved([with_(true)], 'Dave|stake on subnet 2 with Dave_hk'), '0')
})
test('bought and burned: the TAO leaves and no stake arrives', () => {
  const s = ['Eve', 'subtensorModule.addStakeBurn', '@Eve_hk', 2, 3000000000, null] as const
  assert.equal(sayStep(s), "Eve buys subnet 2's coins with 3 TAO and burns them, with Eve")
  assert.match(moved([s], 'Eve|coins'), /^-3\.000/)
  assert.equal(moved([s], 'Eve|stake on subnet 2 with Eve_hk'), '0')
})
test('burned and recycled coins leave the stake', () => {
  for (const [action, word] of [
    ['burnAlpha', 'burns'],
    ['recycleAlpha', 'recycles'],
  ] as const) {
    const s = ['Dave', `subtensorModule.${action}`, '@Dave_hk', 5000000000, 2] as const
    assert.equal(sayStep(s), `Dave ${word} 5 of subnet 2's coins staked with Dave`)
    assert.equal(moved([s], 'Dave|stake on subnet 2 with Dave_hk'), '-5')
  }
})
test('stake given away under another key lands with that person', () => {
  const s = [
    'Dave',
    'subtensorModule.transferStakeAndHotkey',
    '@Ferdie',
    '@Dave_hk',
    '@Eve_hk',
    2,
    2,
    5000000000,
  ] as const
  assert.equal(sayStep(s), 'Dave gives Ferdie 5 of stake, from Dave on subnet 2 to Eve on subnet 2')
  assert.equal(moved([s], 'Dave|stake on subnet 2 with Dave_hk'), '-5')
  assert.match(moved([s], 'Ferdie|stake on subnet 2 with Eve_hk'), /^(5|4\.99)/)
})
