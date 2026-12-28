/** The world every list starts in: two open subnets, six people, real activity already under way. */
import { Chain, START_COINS, type Act, type Spec } from './chain.ts'
import { LIMITS } from './list.ts'
import { stakeGap } from './rules.ts'

export const NETS = [1, 2, 3] as const
const ADMIN = 'Admin'
/** `settled`: first run every one-off change earlier releases made, as the real network already has, so an upgrade only does its own. */
export function makeWorld(spec: Spec, settled = false): Chain {
  const A = (n: string) => spec.address(n),
    tx = spec.api.tx as any,
    q = tx.subtensorModule,
    adm = tx.adminUtils,
    people = [...LIMITS.people, ADMIN]
  const c = new Chain(spec)
  c.start({
    balances: { balances: people.map((n) => [A(n), START_COINS]) },
    subtensorModule: { balancesIssuance: START_COINS * people.length, startCallDelay: 0 },
    aura: { authorities: [A('Author')] },
    sudo: { key: A(ADMIN) },
    evmChainId: { chainId: 42 },
  })
  if (settled) {
    c.forget('system', 'lastRuntimeUpgrade')
    c.block()
    c.forget('subtensorModule', 'networkRegistrationStartBlock') // one old change also paused new subnets for a while; that pause is long over
    c.put('subtensorModule', 'totalStake', (c.read('subtensorModule', 'totalStake') as any).toBigInt() + stakeGap(c)) // the preset fills subnet 1's pool without counting it, so our books would start 1 TAO out
  }
  const must = (label: string, acts: Act[]) => {
    const r = c.block(acts),
      bad = r.findIndex((x) => x !== 'ok')
    const no = c.adminErrors()
    if (bad >= 0 || no.length) throw new Error(`world: ${label} ${bad} ${r[bad]} ${no}`)
  }
  const root = (calls: any[]): Act[] => calls.filter(Boolean).map((x) => [ADMIN, tx.sudo.sudo(x)])
  must(
    'limits',
    root([
      adm.sudoSetAdminFreezeWindow?.(0),
      adm.sudoSetNetworkRateLimit?.(0),
      adm.sudoSetTxRateLimit?.(0),
      q.setPendingChildkeyCooldown(1),
      adm.sudoSetSubtokenEnabled(0, true),
      adm.sudoSetBasketTradingEnabled?.(true),
      tx.lending?.setIsShortingEnabled(true),
      tx.lending?.setIsLongingEnabled(true),
      tx.lending?.setIsBuyLongingEnabled?.(true),
    ]),
  )
  must('open 2', [['Alice', q.registerNetwork(A('Alice_hk'))]])
  must('open 3', [['Bob', q.registerNetwork(A('Bob_hk'))]])
  must('start', [
    ['Alice', q.startCall(2)],
    ['Bob', q.startCall(3)],
  ])
  must(
    'pace',
    root(
      [2, 3].flatMap((n) => [
        adm.sudoSetTempo(n, 6),
        adm.sudoSetWeightsSetRateLimit?.(n, 0),
        adm.sudoSetCommitRevealWeightsEnabled?.(n, false),
        adm.sudoSetMinAllowedWeights?.(n, 1),
      ]),
    ),
  )
  for (const n of ['Charlie', 'Dave', 'Eve']) {
    must('join 2', [[n, q.burnedRegister(2, A(n + '_hk'))]])
    must('join 3', [[n, q.burnedRegister(3, A(n + '_hk'))]])
  }
  must('root', [['Alice', q.rootRegister(A('Alice_hk'))]])
  must(
    'stake',
    ['Alice', 'Charlie', 'Dave', 'Eve'].flatMap(
      (n, i) =>
        [
          [n, q.addStake(A(n + '_hk'), 2, (i + 3) * 400e9)],
          [n, q.addStake(A(n + '_hk'), 3, (i + 1) * 300e9)],
        ] as Act[],
    ),
  )
  must('root stake', [
    ['Alice', q.addStake(A('Alice_hk'), 0, 900e9)],
    ['Ferdie', q.addStake(A('Alice_hk'), 0, 400e9)],
  ])
  if (settled)
    must('price', [
      ['Bob', q.addStake(A('Alice_hk'), 2, 11_000e9)],
      ['Bob', q.addStake(A('Bob_hk'), 3, 5_000e9)],
    ]) // settled pools start cheaper; without this, loans fall under the chain's minimum size and are never compared
  for (let i = 0; i < 20; i++) c.block()
  return c
}
