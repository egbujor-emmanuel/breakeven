/** The whole subnet, start to finish, on a private chain running Bittensor's real v603 code: entries locked, opened by the chain, scored, voted, paid.
 *  Random numbers are drand's real ones for the same moments. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compactStripLength } from '@polkadot/util'
import { Chain, type Spec } from '../../engine/src/chain.ts'
import { toKey } from '../../engine/src/store.ts'
import { makeWorld } from '../../engine/src/world.ts'
import type { List } from '../../engine/src/list.ts'
import { spec as load } from '../../engine/test/kit.ts'
import { closes, closeTime, openRound, readTime } from '../src/clock.ts'
import { votedFor } from '../src/check.ts'
import { catchUp, digest, grow, type Collection } from '../src/collection.ts'
import { gather } from '../src/gather.ts'
import { job, publicRecord, vote } from '../src/validator.ts'
import { sendEntry, sortOut } from '../src/miner.ts'
import { playRound } from '../src/referee.ts'
import type { Net } from '../src/net.ts'
import { matches, replay } from '../src/replay.ts'
import { Team } from '../src/sandbox.ts'
import { setup } from '../src/setup.ts'
import type { Code } from '../src/watch.ts'

const NUMBERS = new URL('./drand-rehearsal.json', import.meta.url),
  HASH = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971'
const saved: Record<string, any> = fs.existsSync(NUMBERS) ? JSON.parse(fs.readFileSync(NUMBERS, 'utf8')) : {}
async function drand(c: Chain, round: number): Promise<void> {
  // what the chain's own off-chain worker does every few seconds
  if (!saved[round]) {
    saved[round] = await (await fetch(`https://api.drand.sh/${HASH}/public/${round}`)).json()
    fs.writeFileSync(NUMBERS, JSON.stringify(saved, null, 1))
  }
  const q = c.spec.api.query as any,
    p = saved[round],
    t = c.spec.reg.createLookupType(q.drand.pulses.meta.type.asMap.value)
  c.store.set(
    toKey(compactStripLength(q.drand.pulses(round))[1]),
    (
      c.spec.reg.createType(t as any, { round, randomness: '0x' + p.randomness, signature: '0x' + p.signature }) as any
    ).toU8a(),
  )
}
/** What each chain looked like at the blocks validators read. */
const past = new WeakMap<Chain, Map<number, Chain>>()
const history = (c: Chain) => past.get(c) ?? past.set(c, new Map()).get(c)!
/** Runs to just past the block everybody reads a round at, and keeps that block. */
const settled = (c: Chain, round: number) => {
  until(c, readTime(round) - 24)
  for (let i = 0; i < 4; i++) {
    c.block()
    history(c).set(c.height, c.fork())
  }
}
const as = (c: Chain, who: string, sent: { section: string; method: string; args: any[] }[] = []): Net => ({
  get: async (s, i, ...k) => c.json(s, i, ...k),
  was: async (b, s, i, ...k) => {
    const old = history(c).get(b)
    if (!old) throw new Error(`block ${b} was not kept`)
    return old.json(s, i, ...k)
  },
  head: async () => c.height,
  madeAt: async (b) => c.time / 1000 - (c.height - b) * 12,
  encode: (t, v) => c.spec.reg.createType(t as any, v as any).toU8a(),
  send: async (section, method, ...args) => {
    sent.push({ section, method, args })
    return c.block([[who, (c.spec.api.tx as any)[section][method](...args)]])[0]!
  },
})
const until = (c: Chain, seconds: number) => {
  while (c.time / 1000 < seconds) c.block()
}
const spec: Spec = await load('v603'),
  NET = 2,
  code = fileURLToPath(new URL('../../runtimes/v603.wasm', import.meta.url))
const v603: Code = { name: 'v603', version: 603, sha256: '', file: code, built: null }
const loan: List = [
    ['Eve', 'lending.openShort', 2, 300000000, 200000000000, 0],
    ['wait', 8],
    ['Eve', 'lending.closeShort', 2, 900000000000],
    ['wait', 7],
  ],
  stake: List = [
    ['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000],
    ['wait', 7],
  ]

test('a whole round on the real chain code', async (t) => {
  const c = makeWorld(spec, true),
    tx = spec.api.tx as any,
    adm = tx.adminUtils,
    A = (n: string) => spec.address(n),
    now = () => c.time / 1000
  assert.deepEqual(c.block([['Admin', tx.sudo.sudo(adm.sudoSetCommitRevealWeightsEnabled(NET, true))]]), ['ok'])
  const round = openRound(now()) + 1
  until(c, closeTime(round - 1) + 660)
  await t.test('miners lock entries; nobody can read them yet', async () => {
    const world = makeWorld(spec, true),
      mine = sortOut(spec, world, [loan, stake, 'junk'])
    assert.equal(mine.send.length, 2)
    assert.equal(mine.bad.length, 1)
    for (const [who, lists] of [
      ['Dave_hk', [loan]],
      ['Eve_hk', [loan, stake]],
    ] as const)
      assert.equal((await sendEntry(as(c, who), NET, A(who), lists, now())).answer, 'ok')
    assert.equal(await gather(as(c, 'Alice_hk'), NET, round), null)
  })
  await t.test('a copied box is opened by the chain but void', async () => {
    const box = (c.read('commitments', 'commitmentOf', NET, A('Eve_hk')) as any).toJSON().info.fields[0]
      .timelockEncrypted
    assert.equal(
      await as(c, 'Charlie_hk').send('commitments', 'setCommitment', NET, {
        fields: [{ TimelockEncrypted: { encrypted: box.encrypted, revealRound: box.revealRound } }],
      }),
      'ok',
    )
  })
  until(c, closeTime(round) + 12)
  await drand(c, closes(round))
  assert.equal(await gather(as(c, 'Alice_hk'), NET, round), null, 'nobody reads a round early')
  const other = c.fork()
  settled(c, round)
  const v = as(c, 'Alice_hk'),
    g = (await gather(v, NET, round))!
  await t.test('the chain opens every entry by itself', () => {
    const uid = (n: string) => [...g.hotkeys].find(([, h]) => h === A(n))![0]
    assert.deepEqual(
      g.entries.map((e) => [e.uid, e.lists]),
      [
        [uid('Dave_hk'), [loan]],
        [uid('Eve_hk'), [loan, stake]],
      ],
    )
    assert.deepEqual(g.void, [{ uid: uid('Charlie_hk'), why: 'made by somebody else' }])
    assert.equal(g.hotkeys.get(g.owner), A('Alice_hk'))
  })
  await t.test(
    'what is sent after the close changes nothing: a late entry is void, and the next entries do not hide this one',
    async () => {
      const send = (who: string, lists: List[], at: number) =>
        sendEntry(as(other, who), NET, A(who), lists, at).then((r) => assert.equal(r.answer, 'ok'))
      await send('Charlie_hk', [loan], closeTime(round) - 100)
      settled(other, round)
      until(other, closeTime(round) + 660)
      await send('Dave_hk', [stake], other.time / 1000)
      await send('Charlie_hk', [loan], other.time / 1000)
      const l = (await gather(as(other, 'Alice_hk'), NET, round))!,
        charlie = [...g.hotkeys].find(([, h]) => h === A('Charlie_hk'))![0]
      assert.deepEqual(l.entries, g.entries)
      assert.deepEqual(l.void, [{ uid: charlie, why: 'sent after the round closed' }])
    },
  )
  const a = await playRound(job(g, code, [], 4, 4), 100),
    shares = new Map(a.shares)
  await t.test('hidden bugs are paid once, to the first', () => {
    assert.ok(a.paid.length > 0)
    const dave = g.entries[0]!.uid
    assert.ok(a.paid.some((p) => p.miner === dave))
    assert.ok([...shares.values()].reduce((x, y) => x + y, 0) <= 1)
  })
  const r = await vote(v, NET, spec.keyring.decodeAddress(A('Alice_hk')), shares, g.owner, now())
  await t.test('the vote is locked, then opened by the chain itself at the predicted epoch', async () => {
    assert.equal(r.answer, 'ok')
    assert.ok(r.opens! > c.height)
    history(c).set(c.height, c.fork())
    assert.equal(await votedFor(v, NET, round), null, 'nobody can read the vote yet')
    const weights = () => (c.read('subtensorModule', 'weights', NET, g.hotkeys.size && g.owner) as any).toJSON()
    assert.deepEqual(weights(), [])
    const at = r.opens!
    const sealed = (c.store, (await import('../src/lock.ts')).roundAt(now() + (at + 3 - c.height) * 12))
    for (let n = sealed - 30; n <= sealed + 2; n++)
      if (saved[n] || (n >= sealed - 7 && n <= sealed + 1)) await drand(c, n)
    while (c.height < at + 6) c.block()
    assert.deepEqual(
      weights().map((w: number[]) => w[0]),
      r.uids,
    )
  })
  await t.test('anybody can find that vote on the chain afterwards and compare it with their own sums', async () => {
    history(c).set(c.height, c.fork())
    assert.deepEqual(await votedFor(v, NET, round), { uids: r.uids, values: r.values, opened: r.opens })
  })
  await t.test('miners who found bugs are paid; the unearned part is burned', () => {
    const pay = (c.read('subtensorModule', 'incentive', NET) as any).toJSON() as number[]
    for (const [uid, s] of shares) if (s > 0) assert.ok(pay[uid]! > 0, `miner ${uid}`)
    const quiet = [...g.hotkeys.keys()].filter((u) => !shares.has(u) && u !== g.owner)
    for (const u of quiet) assert.equal(pay[u], 0)
  })
  const start: Collection = { round: round - 1, lists: [], reports: [], fixed: [] },
    after = await catchUp(start, { net: v, netuid: NET, to: round, code: async () => v603, releases: async () => [], seconds: 100 })
  await t.test('every sound list the chain opened joins the collection, with the miner it came from', () => {
    assert.deepEqual(after, {
      round,
      lists: [
        { list: loan, by: A('Dave_hk'), round },
        { list: stake, by: A('Eve_hk'), round },
      ],
      reports: [],
      fixed: [],
    })
  })
  await t.test(
    'anybody can work the round out again from its public record, and a changed record is noticed',
    async () => {
      const sha = createHash('sha256').update(fs.readFileSync(code)).digest('hex'),
        rec = JSON.parse(JSON.stringify(publicRecord(round, g, a, { name: 'v603', sha256: '', file: sha }, start, r)))
      assert.deepEqual(
        (await replay(rec, 100)).filter((x) => !x.ok),
        [],
      )
      rec.drand.randomness = '00' + rec.drand.randomness.slice(2)
      assert.equal((await replay(rec, 100))[0]!.ok, false)
      assert.deepEqual(
        (await replay({ ...rec, collection: 'abc' }, 100)).map((x) => x.ok),
        [false],
      )
    },
  )
  await t.test('a record that differs from the chain is noticed', async () => {
    const rec = JSON.parse(JSON.stringify(publicRecord(round, g, a, { name: 'v603', sha256: '', file: '' }, start, r))),
      wrong = async (x: typeof rec) => (await matches(x, v, NET)).filter((k) => !k.ok).length
    assert.equal(await wrong(rec), 0)
    assert.equal(await wrong({ ...rec, entries: rec.entries.slice(1) }), 1)
    assert.equal(await wrong({ ...rec, entries: rec.entries.map((e: any) => ({ ...e, lists: [stake] })) }), 1)
  })
  await t.test(
    "next round: a validator that was here all along and one that is new agree, and somebody else's list earns nothing",
    async () => {
      const next = round + 1
      until(c, closeTime(round) + 660)
      assert.equal((await sendEntry(as(c, 'Charlie_hk'), NET, A('Charlie_hk'), [loan, stake], now())).answer, 'ok')
      until(c, closeTime(next) + 12)
      await drand(c, closes(next))
      settled(c, next)
      const o = { net: v, netuid: NET, to: next, code: async () => v603, releases: async () => [], seconds: 100 },
        always = await catchUp(after, o),
        fresh = await catchUp(start, { ...o, players: 1 })
      assert.equal(always.round, next)
      assert.equal(digest(fresh), digest(always))
      assert.deepEqual(always.lists, after.lists, 'a list that is already there keeps its first author')
      const h = (await gather(v, NET, next))!,
        pay = async (k: Collection) =>
          playRound(
            job(
              h,
              code,
              k.lists.map((x) => x.list),
              4,
              4,
            ),
            100,
          )
      assert.equal(h.entries.length, 1)
      assert.ok((await pay(start)).paid.length > 0, 'without the collection the copy would have been paid')
      assert.deepEqual((await pay(after)).paid, [])
      const team = new Team(1, code, 100)
      try {
        await team.open()
        assert.equal((await grow(team, start, g, null, 1)).lists.length, 1, 'past the limit, only the best stay')
      } finally {
        team.stop()
      }
    },
  )
})
test("coins reach a miner with its own wallet; a miner run from the owner's wallet gets nothing", () => {
  const c = makeWorld(spec, true),
    q = (spec.api.tx as any).subtensorModule,
    A = (n: string) => spec.address(n),
    held = (n: string) => BigInt(c.json('subtensorModule', 'totalHotkeyAlpha', A(n), NET) ?? 0),
    uid = (n: string) => c.json('subtensorModule', 'uids', NET, A(n)) as number
  for (const who of ['Alice', 'Ferdie'])
    assert.deepEqual(c.block([[who, q.burnedRegister(NET, A(who + '_h2'))]]), ['ok'])
  const both = [uid('Alice_h2'), uid('Ferdie_h2')]
  assert.deepEqual(c.block([['Alice_hk', q.setWeights(NET, both, [65535, 65535], 0)]]), ['ok'])
  for (let i = 0; i < 20; i++) c.block()
  const pay = c.json('subtensorModule', 'incentive', NET) as number[]
  for (const u of both) assert.ok(pay[u]! > 0, 'the chain works out a share for both')
  assert.ok(held('Ferdie_h2') > 0n, 'coins landed')
  assert.equal(held('Alice_h2'), 0n, "the chain burned the owner's own mining pay")
})
test('opening the subnet: the plan alone sends nothing; doing it twice does nothing twice', async () => {
  const c = makeWorld(spec, true),
    sent: { section: string; method: string; args: any[] }[] = [],
    net = as(c, 'Ferdie', sent),
    crew = as(c, 'Eve', sent),
    A = (n: string) => spec.address(n)
  const p = {
      owner: A('Ferdie'),
      crew: A('Eve'),
      validator: A('Ferdie_hk'),
      miners: [A('Eve_h2'), A('Eve_h3')],
      stake: 50_000_000_000n,
      most: 10n ** 15n,
    },
    run = (go: boolean, n: number | null, plan = p) => setup(net, crew, plan, go, () => {}, n)
  assert.equal(await run(false, null), null)
  assert.equal(sent.length, 0)
  const n = (await run(true, null))!
  assert.equal(n, 4)
  assert.deepEqual(
    sent.map((x) => x.method),
    ['registerNetwork', 'startCall', 'burnedRegister', 'burnedRegister', 'addStake'],
  )
  assert.equal(c.json('subtensorModule', 'owner', A('Eve_h2')), A('Eve'), 'miners belong to their own wallet')
  assert.equal(await run(true, n), n)
  assert.equal(sent.length, 5)
  assert.equal(await run(true, null), n, 'a restart finds the first one')
  assert.equal(sent.length, 5)
  await assert.rejects(run(true, 2), /not ours/)
  await assert.rejects(run(true, n, { ...p, crew: p.owner }), /own wallet/)
  const d = makeWorld(spec, true)
  await assert.rejects(
    setup(as(d, 'Ferdie'), as(d, 'Eve'), { ...p, most: 1n }, true, () => {}, null),
    /may cost more/,
  )
})
test("an empty miners' wallet is given exactly enough to join, and no more than allowed", async () => {
  const c = makeWorld(spec, true),
    sent: { section: string; method: string; args: any[] }[] = [],
    A = (n: string) => spec.address(n),
    p = {
      owner: A('Alice'),
      crew: A('Zed'),
      validator: A('Alice_hk'),
      miners: [A('Zed_hk'), A('Zed_h2'), A('Zed_h3')],
      stake: 0n,
      most: 10n ** 15n,
    }
  await assert.rejects(
    setup(as(c, 'Alice'), as(c, 'Zed'), { ...p, most: 1n }, true, () => {}, NET),
    /joining costs/,
  )
  assert.equal(await setup(as(c, 'Alice', sent), as(c, 'Zed', sent), p, true, () => {}, NET), NET)
  assert.deepEqual(
    sent.map((x) => x.method),
    ['transferKeepAlive', 'burnedRegister', 'burnedRegister', 'burnedRegister'],
  )
  const left = BigInt(c.json('system', 'account', A('Zed')).data.free),
    given = sent[0]!.args[1] as bigint
  assert.ok(left < given / 10n, `left over: ${left} of ${given}`)
})
