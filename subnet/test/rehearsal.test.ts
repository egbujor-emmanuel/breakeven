/** The whole subnet, start to finish, on a private chain running Bittensor's real v603 code: entries locked, opened by the chain, scored, voted, paid.
 *  Random numbers are drand's real ones for the same moments. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compactStripLength } from '../../engine/node_modules/@polkadot/util/index.js'
import { Chain, type Spec } from '../../engine/src/chain.ts'
import { toKey } from '../../engine/src/store.ts'
import { makeWorld } from '../../engine/src/world.ts'
import type { List } from '../../engine/src/list.ts'
import { spec as load } from '../../engine/test/kit.ts'
import { closes, closeTime, openRound } from '../src/clock.ts'
import { gather, job, learned, publicRecord, vote } from '../src/validator.ts'
import { sendEntry, sortOut } from '../src/miner.ts'
import { playRound } from '../src/sandbox.ts'
import type { Net } from '../src/net.ts'
import { setup } from '../src/setup.ts'

const NUMBERS = new URL('./drand-rehearsal.json', import.meta.url), HASH = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971'
const saved: Record<string, any> = fs.existsSync(NUMBERS) ? JSON.parse(fs.readFileSync(NUMBERS, 'utf8')) : {}
async function drand(c: Chain, round: number): Promise<void> { // what the chain's own off-chain worker does every few seconds
  if (!saved[round]) { saved[round] = await (await fetch(`https://api.drand.sh/${HASH}/public/${round}`)).json(); fs.writeFileSync(NUMBERS, JSON.stringify(saved, null, 1)) }
  const q = c.spec.api.query as any, p = saved[round], t = c.spec.reg.createLookupType(q.drand.pulses.meta.type.asMap.value)
  c.store.set(toKey(compactStripLength(q.drand.pulses(round))[1]), (c.spec.reg.createType(t as any, { round, randomness: '0x' + p.randomness, signature: '0x' + p.signature }) as any).toU8a())
}
const as = (c: Chain, who: string, sent: { section: string; method: string; args: any[] }[] = []): Net => ({
  get: async (s, i, ...k) => c.json(s, i, ...k), head: async () => c.height, madeAt: async (b) => c.time / 1000 - (c.height - b) * 12, encode: (t, v) => c.spec.reg.createType(t as any, v as any).toU8a(),
  send: async (section, method, ...args) => { sent.push({ section, method, args }); return c.block([[who, (c.spec.api.tx as any)[section][method](...args)]])[0]! },
})
const until = (c: Chain, seconds: number) => { while (c.time / 1000 < seconds) c.block() }
const spec: Spec = await load('v603'), NET = 2, code = fileURLToPath(new URL('../../runtimes/v603.wasm', import.meta.url))
const loan: List = [['Eve', 'lending.openShort', 2, 300000000, 200000000000, 0], ['wait', 8], ['Eve', 'lending.closeShort', 2, 900000000000], ['wait', 7]], stake: List = [['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000], ['wait', 7]]

test('a whole round on the real chain code', async (t) => {
  const c = makeWorld(spec, true), tx = spec.api.tx as any, adm = tx.adminUtils, A = (n: string) => spec.address(n), now = () => c.time / 1000
  assert.deepEqual(c.block([['Admin', tx.sudo.sudo(adm.sudoSetCommitRevealWeightsEnabled(NET, true))]]), ['ok'])
  const round = openRound(now()) + 1; until(c, closeTime(round - 1) + 660)
  await t.test('miners lock entries; nobody can read them yet', async () => {
    const world = makeWorld(spec, true), mine = sortOut(spec, world, [loan, stake, 'junk']); assert.equal(mine.send.length, 2); assert.equal(mine.bad.length, 1)
    for (const [who, lists] of [['Dave_hk', [loan]], ['Eve_hk', [loan, stake]]] as const) assert.equal((await sendEntry(as(c, who), NET, A(who), lists, now())).answer, 'ok')
    assert.equal(await gather(as(c, 'Alice_hk'), NET, round), null)
  })
  await t.test('a copied box is opened by the chain but void', async () => {
    const box = (c.read('commitments', 'commitmentOf', NET, A('Eve_hk')) as any).toJSON().info.fields[0].timelockEncrypted
    assert.equal(await as(c, 'Charlie_hk').send('commitments', 'setCommitment', NET, { fields: [{ TimelockEncrypted: { encrypted: box.encrypted, revealRound: box.revealRound } }] }), 'ok')
  })
  until(c, closeTime(round) + 12); await drand(c, closes(round)); c.block()
  const v = as(c, 'Alice_hk'), g = (await gather(v, NET, round))!
  await t.test('the chain opens every entry by itself', () => {
    const uid = (n: string) => [...g.hotkeys].find(([, h]) => h === A(n))![0]
    assert.deepEqual(g.entries.map((e) => [e.uid, e.lists]), [[uid('Dave_hk'), [loan]], [uid('Eve_hk'), [loan, stake]]]); assert.deepEqual(g.void, [{ uid: uid('Charlie_hk'), why: 'made by somebody else' }]); assert.equal(g.hotkeys.get(g.owner), A('Alice_hk'))
  })
  const a = await playRound(job(g, code, [], 4), 100), shares = new Map(a.shares)
  await t.test('hidden bugs are paid once, to the first', () => { assert.ok(a.paid.length > 0); const dave = g.entries[0]!.uid; assert.ok(a.paid.some((p) => p.miner === dave)); assert.ok([...shares.values()].reduce((x, y) => x + y, 0) <= 1) })
  const r = await vote(v, NET, spec.keyring.decodeAddress(A('Alice_hk')), shares, g.owner, now())
  await t.test('the vote is locked, then opened by the chain itself at the predicted epoch', async () => {
    assert.equal(r.answer, 'ok'); assert.ok(r.opens! > c.height); const weights = () => (c.read('subtensorModule', 'weights', NET, g.hotkeys.size && g.owner) as any).toJSON()
    assert.deepEqual(weights(), []); const at = r.opens!; const sealed = (c.store, (await import('../src/lock.ts')).roundAt(now() + (at + 3 - c.height) * 12))
    for (let n = sealed - 30; n <= sealed + 2; n++) if (saved[n] || (n >= sealed - 7 && n <= sealed + 1)) await drand(c, n)
    while (c.height < at + 6) c.block(); assert.deepEqual(weights().map((w: number[]) => w[0]), r.uids)
  })
  await t.test('miners who found bugs are paid; the unearned part is burned', () => {
    const pay = (c.read('subtensorModule', 'incentive', NET) as any).toJSON() as number[]; for (const [uid, s] of shares) if (s > 0) assert.ok(pay[uid]! > 0, `miner ${uid}`); const quiet = [...g.hotkeys.keys()].filter((u) => !shares.has(u) && u !== g.owner); for (const u of quiet) assert.equal(pay[u], 0)
  })
  await t.test('the public record says who earned what, and the lists that earned join the collection', () => { const rec = publicRecord(round, g, a, 'v603', [], r); assert.equal(rec.entries.length, 2); assert.equal(rec.alarms, 0); assert.ok(learned(g, a).length > 0) })
})
test('opening the subnet: the plan alone sends nothing; doing it twice does nothing twice', async () => {
  const c = makeWorld(spec, true), sent: { section: string; method: string; args: any[] }[] = [], net = as(c, 'Ferdie', sent), A = (n: string) => spec.address(n), p = { owner: A('Ferdie'), validator: A('Ferdie_hk'), miners: [A('Ferdie_h2'), A('Ferdie_h3')], stake: 50_000_000_000n, most: 10n ** 15n }
  assert.equal(await setup(net, p, false, () => {}, null), null); assert.equal(sent.length, 0)
  const n = (await setup(net, p, true, () => {}, null))!; assert.equal(n, 4); assert.deepEqual(sent.map((x) => x.method), ['registerNetwork', 'startCall', 'burnedRegister', 'burnedRegister', 'addStake'])
  assert.equal(await setup(net, p, true, () => {}, n), n); assert.equal(sent.length, 5); assert.equal(await setup(net, p, true, () => {}, null), n, 'a restart finds the first one'); assert.equal(sent.length, 5); await assert.rejects(setup(net, p, true, () => {}, 2), /not ours/); await assert.rejects(setup(as(makeWorld(spec, true), 'Ferdie'), { ...p, most: 1n }, true, () => {}, null), /may cost more/)
})
