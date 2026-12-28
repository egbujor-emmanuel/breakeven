import fs from 'node:fs'
import { Spec, Chain, PEOPLE, START_COINS, type Act } from './src/chain.ts'
import { gaps } from './src/rules.ts'
for (const [v, burn] of [['v603', 1], ['v491', 1], ['v491', 0]] as const) {
  let t = performance.now(); const lap = () => { const x = performance.now() - t; t = performance.now(); return x.toFixed(0) + 'ms' }
  const spec = await Spec.load(fs.readFileSync(`../runtimes/${v}.wasm`)); const load = lap()
  const A = (n: string) => spec.address(n), q = spec.api.tx.subtensorModule as any, adm = spec.api.tx.adminUtils as any, root = (x: any): Act => ['Alice', (spec.api.tx.sudo as any).sudo(x)]
  const c = new Chain(spec)
  c.start({ balances: { balances: PEOPLE.map((n) => [A(n), START_COINS]) }, subtensorModule: { balancesIssuance: START_COINS * 6, startCallDelay: 0 }, aura: { authorities: [A('Alice')] }, sudo: { key: A('Alice') }, evmChainId: { chainId: 42 } })
  console.log(v, burn, 'load', load, 'start', lap(), c.store.size)
  const three = ['Charlie', 'Dave', 'Eve']
  console.log(c.block([['Bob', q.registerNetwork(A('Bob_hk'))]]).join(), lap())
  console.log(c.block([['Bob', q.startCall(2)], root(adm.sudoSetTempo(2, 5)), root(q.setPendingChildkeyCooldown(1)), ...(burn ? [root(adm.sudoSetCkBurn('1844674407370955161'))] : [])]).join(), lap())
  console.log(c.block(three.map((n) => [n, q.burnedRegister(2, A(n + '_hk'))])).join(), lap())
  console.log(c.block(three.map((n) => [n, q.addStake(A(n + '_hk'), 2, 50000000000)])).join(), lap())
  console.log(c.block([['Charlie', q.setChildren(A('Charlie_hk'), 2, [['9223372036854775807', A('Dave_hk')]])]]).join(), lap())
  for (let i = 0; i < 4; i++) { for (let j = 0; j < 6; j++) c.block(); console.log('6 blocks', lap(), gaps(c, [2]).map((g) => g.rule + ' ' + g.off).join(', ')) }
}
