/** The first engine we used was Chopsticks, the ecosystem's own tool. These are its numbers; ours must match to the last unit. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chain, PEOPLE, START_COINS, type Act } from '../src/chain.ts'
import { gaps, holdings } from '../src/rules.ts'
import { play, type List } from '../src/list.ts'
import { makeWorld, NETS } from '../src/world.ts'
import { judge, onReal } from '../src/judge.ts'
import { Hideout } from '../src/planted.ts'
import { spec as load, wasm } from './kit.ts'

async function drift(version: string, burn: boolean): Promise<string[]> {
  const spec = await load(version),
    A = (n: string) => spec.address(n),
    q = spec.api.tx.subtensorModule as any,
    adm = spec.api.tx.adminUtils as any
  const root = (x: any): Act => ['Alice', (spec.api.tx.sudo as any).sudo(x)],
    three = ['Charlie', 'Dave', 'Eve'],
    c = new Chain(spec)
  c.start({
    balances: { balances: PEOPLE.map((n) => [A(n), START_COINS]) },
    subtensorModule: { balancesIssuance: START_COINS * 6, startCallDelay: 0 },
    aura: { authorities: [A('Alice')] },
    sudo: { key: A('Alice') },
    evmChainId: { chainId: 42 },
  })
  c.block([['Bob', q.registerNetwork(A('Bob_hk'))]])
  c.block([
    ['Bob', q.startCall(2)],
    root(adm.sudoSetTempo(2, 5)),
    root(q.setPendingChildkeyCooldown(1)),
    ...(burn ? [root(adm.sudoSetCkBurn('1844674407370955161'))] : []),
  ])
  c.block(three.map((n) => [n, q.burnedRegister(2, A(n + '_hk'))]))
  c.block(three.map((n) => [n, q.addStake(A(n + '_hk'), 2, 50000000000)]))
  c.block([['Charlie', q.setChildren(A('Charlie_hk'), 2, [['9223372036854775807', A('Dave_hk')]])]])
  return [0, 1, 2, 3].map(() => {
    for (let j = 0; j < 6; j++) c.block()
    const g = gaps(c, [2]).find((x) => x.rule === 'subnet')!.off
    return String(g < 0n ? -g : g)
  })
}
test("the team's own past bug shows up on the old release (v491)", async () =>
  assert.deepEqual(await drift('v491', true), ['22', '148077657', '221313400', '294042371']))
test('the old release drifts even with that setting off', async () =>
  assert.deepEqual(await drift('v491', false), ['22', '46', '64', '82']))
test('the same list balances exactly on the new release (v603)', async () =>
  assert.deepEqual(await drift('v603', true), ['0', '0', '0', '0']))

const spec = await load('v603'),
  world = makeWorld(spec)
const busy: List = [
  ['Dave', 'lending.openLong', 2, 12000000000, 30000000000, '@Dave_hk'],
  ['Eve', 'subtensorModule.removeStakeFullLimit', '@Eve_hk', 2, null],
  ['wait', 8],
  ['Dave', 'lending.closeLong', 2],
  ['wait', 7],
]
test('an open long is counted, so honest borrowing raises no alarm', () => {
  const c = world.fork(),
    v = judge(world, busy, spec)
  assert.equal(v.why, null)
  assert.ok(v.told.every((t) => t.answer === 'ok'))
  play(c, busy.slice(0, 1))
  assert.ok([...c.table('lending', 'longPositions')].length === 1)
})
test('the same list always ends the same way', () => {
  const [a, b] = [0, 1].map(() => {
    const c = world.fork()
    play(c, busy)
    return holdings(c)
  })
  assert.deepEqual(a, b)
})
test('playing a list never changes the starting world', () => {
  const before = holdings(world)
  judge(world, busy, spec)
  assert.deepEqual(holdings(world), before)
})
test('hiding a bug never changes the real code', () => {
  const w = wasm('v603'),
    copy = w.slice(),
    h = new Hideout(spec, w)
  h.planted(0)
  h.planted(h.sites.length - 1)
  assert.deepEqual(w, copy)
  assert.equal(judge(world, busy, spec, onReal(world, busy)).why, null)
  assert.equal(NETS.length, 3)
})
