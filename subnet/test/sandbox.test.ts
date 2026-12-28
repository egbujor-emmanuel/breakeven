import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { playRound, type Job } from '../src/referee.ts'
import { start, Team } from '../src/sandbox.ts'
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url)), code = at('../../runtimes/v603.wasm')
test('a player that has been taken over can read no key, write nothing and start nothing', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'breakeven-')), key = path.join(dir, 'key.json'); fs.writeFileSync(key, 'secret'); const sealed = at('../../private/secret.test'); fs.mkdirSync(path.dirname(sealed), { recursive: true }); fs.writeFileSync(sealed, 'secret'); process.env.BREAKEVEN_TEST_SECRET = 'secret'
  const p = start(at('./fixtures/thief.ts')), r = await p.ask(key); p.stop(); fs.rmSync(sealed); assert.deepEqual(r.worked, []); assert.deepEqual(r.env.filter((k: string) => !['HOMEDRIVE', 'HOMEPATH', 'PATH', 'USERDOMAIN', 'USERNAME', 'USERPROFILE', 'LOGONSERVER', 'SYSTEMDRIVE', 'TEMP', 'TMP', 'WINDIR'].includes(k.toUpperCase())), []) // Windows itself always hands these to a program
})
test('a player that never finishes is stopped', async () => { await assert.rejects(new Team(1, code, 3, at('./fixtures/sleeper.ts')).open(), /longer than 3 seconds/) })
test('a list pays in the round it was made for: sent again later by anybody, it earns nothing, even if it had not been paid', async () => {
  const lists = [[['Eve', 'lending.openShort', 2, 300000000, 200000000000, 0], ['wait', 8], ['Eve', 'lending.closeShort', 2, 900000000000], ['wait', 7]], [['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000], ['wait', 7]]] as any[]
  const round = (seed: string, miner: number, known: any[]): Job => ({ seed, quota: 2, tries: 2, code, known, entries: [{ miner, block: 1, index: 0, lists }] })
  const one = await playRound(round('first', 5, []), 100); assert.deepEqual(one.joins.map((j) => j.list).sort(), [0, 1], 'both lists join, paid or not')
  const [copied, fresh] = await Promise.all([playRound(round('second', 9, one.joins.map((j) => lists[j.list])), 100, 1), playRound(round('second', 9, []), 100, 1)])
  assert.ok(fresh.paid.length > 0, 'the same lists would have been paid if they were new'); assert.deepEqual([copied.paid, copied.joins], [[], []])
})
test('an entry that kills the player is void, and everybody else is still scored', async () => {
  const entry = (miner: number, ...lists: unknown[]) => ({ miner, block: miner, index: 0, lists }), fine = [['wait', 1]]
  for (const size of [1, 3]) {
    const a = await playRound({ seed: 'fragile', quota: 2, tries: 2, code, known: [], entries: [entry(1, [['dies at once']], fine), entry(2, [['dies later']]), entry(3, fine)] }, 60, size, at('./fixtures/fragile.ts'))
    assert.deepEqual(a.void.map((v) => [v.miner, v.list]), [[1, 0], [1, 1]]); assert.match(a.void[0]!.why, /stopped the program/); assert.deepEqual(a.paid.map((p) => p.miner), [3, 3])
  }
})
test('a question that cannot even be written down fails alone', async () => {
  const p = start(at('./fixtures/fragile.ts')), loop: any = {}; loop.me = loop
  await assert.rejects(p.ask(loop)); assert.deepEqual(await p.ask({ do: 'open' }), { places: 4 }); p.stop()
})
test('a real round: honest miners are paid, junk is void, a late copy earns nothing', async () => {
  const good = [[['Eve', 'lending.openShort', 2, 300000000, 200000000000, 0], ['wait', 8], ['Eve', 'lending.closeShort', 2, 900000000000], ['wait', 7]], [['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000], ['wait', 7]]]
  const round: Job = { seed: 'test-1', quota: 3, tries: 3, code, known: [], entries: [{ miner: 4, block: 20, index: 0, lists: good }, { miner: 3, block: 10, index: 0, lists: good }, { miner: 9, block: 5, index: 0, lists: ['rm -rf', [['Eve', 'sudo.sudo', 1]]] }] }, [a, b] = await Promise.all([playRound(round, 100, 1), playRound(round, 100, 2)]); assert.deepEqual(b, a, 'the answer does not depend on how many players share the work')
  assert.equal(a.paid.length + a.missed.length, 3); assert.ok(a.paid.length > 0); assert.ok(a.paid.every((p) => p.miner === 3)); assert.deepEqual(a.void.map((v) => v.miner), [9, 9]); assert.deepEqual(a.alarms, []); assert.equal(a.release, null)
  assert.ok(Math.abs(a.shares[0]![1] - a.paid.length / 3) < 1e-9)
})
test('an entry gets a fixed amount of a validator\'s time: lists past the budget are void, whatever else they contain', async () => {
  const stake = (n: number) => [['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 70000000000 + n], ['wait', 39], ['wait', 40]]
  const a = await playRound({ seed: 'budget', quota: 1, tries: 1, code, known: [], entries: [{ miner: 7, block: 1, index: 0, lists: [stake(0), stake(1), stake(2), [['wait', 1]]] }] }, 100)
  assert.deepEqual(a.void, [{ miner: 7, list: 3, why: 'the entry is longer than 240 blocks' }])
})
