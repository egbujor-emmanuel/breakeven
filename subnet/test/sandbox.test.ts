import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { setTimeout as rest } from 'node:timers/promises'
import { Player } from '../src/player.ts'
import { inspect, playRound, type Job } from '../src/referee.ts'
import { alone, start, Team } from '../src/sandbox.ts'
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url)),
  code = at('../../runtimes/v603.wasm')
test('a player that has been taken over can read no key, write nothing, start nothing and reach nobody', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'breakeven-')),
    key = path.join(dir, 'key.json'),
    sealed = at('../../private/secret.test'),
    inside = at('../secret.test')
  fs.mkdirSync(path.dirname(sealed), { recursive: true })
  for (const f of [key, sealed, inside]) fs.writeFileSync(f, 'secret')
  process.env.BREAKEVEN_TEST_SECRET = 'secret'
  let calls = 0
  const listener = net.createServer((s) => {
    calls++
    s.on('error', () => {}).end()
  })
  await new Promise<void>((up) => listener.listen(0, '127.0.0.1', up))
  const p = start(at('./fixtures/thief.ts'))
  try {
    const r = await p.ask({ key, inside, port: (listener.address() as net.AddressInfo).port })
    assert.deepEqual(r.worked, [])
    assert.deepEqual(r.env, [])
    assert.equal(calls, 0, 'nobody rang')
    assert.deepEqual(fs.readdirSync(dir), ['key.json'])
  } finally {
    p.stop()
    listener.close()
    for (const f of [sealed, inside]) fs.rmSync(f)
  }
})
test('no other program can switch on the debugger of a running validator or miner', async () => {
  const opened = async (...flags: string[]) => {
    const p = spawn(process.execPath, [...flags, '-e', 'console.log(1); setInterval(() => {}, 1000)'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let said = ''
    p.stderr.on('data', (d) => {
      said += d
    })
    await new Promise((up) => p.stdout.once('data', up))
    try {
      ;(process as any)._debugProcess(p.pid)
    } catch {
      /* refused */
    }
    await rest(1500)
    p.kill()
    return /Debugger listening/.test(said)
  }
  assert.equal(await opened(), true, 'without the flag it works, so this test can see the attack')
  assert.equal(await opened('--disable-sigusr1'), false)
  const scripts = JSON.parse(fs.readFileSync(at('../../package.json'), 'utf8')).scripts
  for (const s of ['miner', 'validator']) assert.match(scripts[s], /--disable-sigusr1/)
})
test("the search for new lists runs in a player too, so strangers' lists never play next to a miner's key", async () => {
  const known = [
    [
      ['Eve', 'subtensorModule.removeStake', '@Eve_hk', 2, 3000000000],
      ['wait', 7],
    ],
    [['Eve', 'gone.action', 1]],
  ] as any[]
  const { send, said } = await alone(code, 90, 'search', { known, seeds: [], about: 'Stake', seed: 5, seconds: 10 })
  assert.ok(send.length > 0)
  assert.match(said.join(), /tried \d+ lists/)
  assert.doesNotMatch(fs.readFileSync(at('../src/main.ts'), 'utf8'), /search\.ts|planted\.ts/)
})
test('a player that never finishes is stopped', async () => {
  await assert.rejects(new Team(1, code, 3, at('./fixtures/sleeper.ts')).open(), /longer than 3 seconds/)
})
test('a list that is already in the collection earns nothing, whoever sends it', async () => {
  const lists = [
    [
      ['Eve', 'lending.openShort', 2, 300000000, 200000000000, 0],
      ['wait', 8],
      ['Eve', 'lending.closeShort', 2, 900000000000],
      ['wait', 7],
    ],
    [
      ['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000],
      ['wait', 7],
    ],
  ] as any[]
  const round = (seed: string, miner: number, known: any[]): Job => ({
    seed,
    quota: 2,
    tries: 2,
    code,
    known,
    entries: [{ miner, block: 1, index: 0, lists }],
  })
  const [copied, fresh] = await Promise.all([
    playRound(round('second', 9, lists), 100, 1),
    playRound(round('second', 9, []), 100, 1),
  ])
  assert.ok(fresh.paid.length > 0, 'the same lists would have been paid if they were new')
  assert.deepEqual(copied.paid, [])
})
test('an entry that kills the player is void, and everybody else is still scored', async () => {
  const entry = (miner: number, ...lists: unknown[]) => ({ miner, block: miner, index: 0, lists }),
    fine = [['wait', 1]]
  for (const size of [1, 3]) {
    const a = await playRound(
      {
        seed: 'fragile',
        quota: 2,
        tries: 2,
        code,
        known: [],
        entries: [entry(1, [['dies at once']], fine), entry(2, [['dies later']]), entry(3, fine)],
      },
      60,
      size,
      at('./fixtures/fragile.ts'),
    )
    assert.deepEqual(
      a.void.map((v) => [v.miner, v.list]),
      [
        [1, 0],
        [1, 1],
      ],
    )
    assert.match(a.void[0]!.why, /stopped the program/)
    assert.deepEqual(
      a.paid.map((p) => p.miner),
      [3, 3],
    )
  }
})
test('a question that cannot even be written down fails alone', async () => {
  const p = start(at('./fixtures/fragile.ts')),
    loop: any = {}
  loop.me = loop
  await assert.rejects(p.ask(loop))
  assert.deepEqual(await p.ask({ do: 'open' }), { places: 4 })
  p.stop()
})
test('an entry that cannot be handed over is void, and everybody else is still scored', async () => {
  let deep: unknown = []
  for (let i = 0; i < 20_000; i++) deep = [deep]
  const a = await playRound(
    {
      seed: 'fragile',
      quota: 2,
      tries: 2,
      code,
      known: [],
      entries: [
        { miner: 1, block: 1, index: 0, lists: [deep] },
        { miner: 3, block: 3, index: 0, lists: [[['wait', 1]]] },
      ],
    },
    60,
    1,
    at('./fixtures/fragile.ts'),
  )
  assert.deepEqual(
    a.void.map((v) => v.miner),
    [1],
  )
  assert.deepEqual(
    a.paid.map((p) => p.miner),
    [3, 3],
  )
})
test('a real round: honest miners are paid, junk is void, a late copy earns nothing', async () => {
  const good = [
    [
      ['Eve', 'lending.openShort', 2, 300000000, 200000000000, 0],
      ['wait', 8],
      ['Eve', 'lending.closeShort', 2, 900000000000],
      ['wait', 7],
    ],
    [
      ['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000],
      ['wait', 7],
    ],
  ]
  const round: Job = {
      seed: 'test-1',
      quota: 3,
      tries: 3,
      code,
      known: [],
      entries: [
        { miner: 4, block: 20, index: 0, lists: good },
        { miner: 3, block: 10, index: 0, lists: good },
        { miner: 9, block: 5, index: 0, lists: ['rm -rf', [['Eve', 'sudo.sudo', 1]]] },
      ],
    },
    [a, b] = await Promise.all([playRound(round, 100, 1), playRound(round, 100, 2)])
  assert.deepEqual(b, a, 'the answer does not depend on how many players share the work')
  assert.equal(a.paid.length + a.known.length + a.missed.length, 3)
  assert.ok(a.paid.length > 0)
  assert.ok(a.paid.every((p) => p.miner === 3))
  assert.deepEqual(
    a.void.map((v) => v.miner),
    [9, 9],
  )
  assert.deepEqual(a.alarms, [])
  assert.equal(a.release, null)
  assert.ok(Math.abs(a.shares[0]![1] - a.paid.length / 3) < 1e-9)
})
test("an entry gets a fixed amount of a validator's time: lists past the budget are void, whatever else they contain", async () => {
  const stake = (n: number) => [
    ['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000 + n],
    ['wait', 39],
    ['wait', 40],
  ]
  const a = await playRound(
    {
      seed: 'budget',
      quota: 1,
      tries: 1,
      code,
      known: [],
      entries: [{ miner: 7, block: 1, index: 0, lists: [stake(0), stake(1), stake(2), [['wait', 1]]] }],
    },
    100,
  )
  assert.deepEqual(a.void, [{ miner: 7, list: 3, why: 'the entry is longer than 240 blocks' }])
})
const waiting = (known: any[], ...lists: any[][]) => released(known, 60, ...lists),
  released = (known: any[], seconds: number, ...lists: any[][]) =>
  playRound(
    {
      seed: 'release',
      quota: 2,
      tries: 2,
      code,
      known,
      entries: lists.map((l, i) => ({ miner: i + 1, block: i + 1, index: 0, lists: l })),
      release: { old: 'old', new: 'new' },
    },
    seconds,
    1,
    at('./fixtures/fragile.ts'),
  )
test('showing that a waiting release is worse than anybody knew earns a sixth of the round for each step worse, once', async () => {
  const worse = [['worse']],
    fine = [['wait', 1]],
    a = await waiting([], [fine], [worse], [worse])
  assert.deepEqual(a.release, {
    before: 'same',
    raised: [
      { level: 'money moves', miner: 2, list: 0 },
      { level: 'books off', miner: 2, list: 0 },
    ],
  })
  const share = new Map(a.shares)
  assert.equal(share.get(3), undefined, 'the second to say so earns nothing')
  assert.ok(Math.abs(share.get(2)! - 2 / 6) < 1e-9)
  assert.ok(Math.abs(share.get(1)! - 4 / 6) < 1e-9, 'the hidden mistakes share what is left')
  assert.deepEqual((await waiting([worse], [worse])).release, { before: 'books off', raised: [] }, 'already known')
})
test('a list that stops the player on the waiting release costs nobody the round', async () => {
  const a = await waiting([], [[['dies on the release']]], [[['worse']]])
  assert.deepEqual(
    a.release!.raised.map((r) => r.miner),
    [2, 2],
  )
})
test('a new release that takes too long to play costs nobody the round', async () => {
  const slow = Array.from({ length: 50 }, (_, i) => [['slow on the release', i]]),
    known = await released(slow, 10, [[['worse']]])
  assert.deepEqual([known.release, known.paid.length], [null, 2], 'nobody can tell what is new, and the mistakes are still paid')
  const sent = await released([], 10, [[['worse']]], slow)
  assert.deepEqual(sent.release!.raised.map((r) => r.miner), [1, 1], 'the earliest are played first')
})
test('every round of a long catch-up gets its own time, however full it is', async () => {
  const team = new Team(1, code, 1.5, at('./fixtures/fragile.ts')),
    read = () => team.ask('entry', { lists: [[['takes a while']]] })
  await team.open()
  team.again(60)
  for (let i = 0; i < 4; i++) assert.equal((await read()).length, 1)
  team.stop()
  const short = new Team(1, code, 1, at('./fixtures/fragile.ts'))
  await assert.rejects(async () => {
    for (let i = 0; i < 4; i++) await short.ask('entry', { lists: [[['takes a while']]] })
  }, /took longer than 1 seconds/)
})
test('an entry that was read for the score is not played again for the collection', async () => {
  const list = [['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000]],
    team = new Team(1, code, 120),
    looks = await inspect(team, [list])
  team.stop()
  const other = new Team(1, code, 120)
  assert.deepEqual(await inspect(other, [list]), looks, 'a team that has not even started knows the answer')
  assert.equal(other.places, 0)
  other.stop()
})
test('when time runs short the earliest entries are still paid, and only the ones not reached are void', async () => {
  const slow = [['takes a while']],
    a = await playRound(
      {
        seed: 'short of time',
        quota: 2,
        tries: 2,
        code,
        known: [],
        entries: Array.from({ length: 9 }, (_, i) => ({ miner: 9 - i, block: 9 - i, index: 0, lists: [slow] })),
      },
      6,
      1,
      at('./fixtures/fragile.ts'),
    )
  assert.ok(a.void.length > 0 && a.void.length < 9, `${a.void.length} of 9 not reached`)
  assert.ok(a.void.every((v) => /no time was left/.test(v.why)))
  assert.ok(Math.min(...a.void.map((v) => v.miner)) > 1, 'the latest entries are the ones left out')
  assert.deepEqual(
    a.paid.map((p) => p.miner),
    [1, 1],
  )
})
test('a list the collection had to drop still pays nobody, also with other amounts or a step added', async () => {
  const old = [['Eve', 'a.b', 1], ['wait', 2], ['Eve', 'a.c', 2]] as any,
    again = [['Dave', 'a.b', 7], ['Dave', 'a.x'], ['Dave', 'a.c', 9]] as any,
    round = (dropped: any[]) =>
      playRound(
        {
          seed: 'again',
          quota: 2,
          tries: 2,
          code,
          known: [],
          dropped,
          entries: [{ miner: 3, block: 1, index: 0, lists: [again] }],
        },
        60,
        1,
        at('./fixtures/fragile.ts'),
      )
  assert.equal((await round([])).paid.length, 2, 'new, it would have been paid')
  const a = await round([old])
  assert.deepEqual([a.paid.length, a.known.length], [0, 2])
  assert.equal((await round([[['Eve', 'a.z']]])).paid.length, 2, 'an unrelated old list changes nothing')
})
test("an entry that makes the chain work far too long is void, and so is what comes after it", async () => {
  const p = new Player(),
    list = [
      ['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000],
      ['wait', 7],
    ]
  await p.open({ code })
  assert.ok('list' in p.entry({ lists: [list] })[0]!, 'an ordinary entry is far below the limit')
  const short = p.entry({ lists: [list, list] }, 1000)
  assert.ok(short.every((l) => 'bad' in l && /work far longer/.test(l.bad)))
})
test("a miner's own file is played away from the key too", async () => {
  const good = [['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000]],
    r = await alone(code, 90, 'sort', { lists: [good, 'junk'] })
  assert.deepEqual([r.send, r.jackpot, r.bad.length], [[good], [], 1])
  assert.doesNotMatch(fs.readFileSync(at('../src/mining.ts'), 'utf8'), /world\.ts|sortOut/)
})
