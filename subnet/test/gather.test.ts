/** Reading a round when something is missing: no random number, no vote, no answer from GitHub. The chain here is a stand-in; the random number is drand's real one. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { check, lastVoted, linesOf, append, votedFor } from '../src/check.ts'
import { closes, closeTime, QUIET, readTime, STEP } from '../src/clock.ts'
import { catchUp, type Collection } from '../src/collection.ts'
import { pack } from '../src/entry.ts'
import { gather } from '../src/gather.ts'
import type { Net } from '../src/net.ts'
import { related, relatedTo } from '../src/related.ts'
import { replay } from '../src/replay.ts'
import { newSince } from '../src/scoring.ts'
import { publicRecord } from '../src/validator.ts'
import { fromFeed } from '../src/watch.ts'
import type { List } from '../../engine/src/list.ts'

const saved = JSON.parse(fs.readFileSync(new URL('./drand-rehearsal.json', import.meta.url), 'utf8')),
  round = Number(Object.keys(saved).find((n) => Number(n) % STEP === 0)) / STEP,
  NET = 2,
  START = closeTime(round) - 1_200_000,
  block = (seconds: number) => Math.floor((seconds - START) / 12),
  list: List = [['Eve', 'balances.transferAll', '@Bob', false]],
  HEAD = block(readTime(round + 2))
/** `sent`: the block each miner sent at. Key 0 is the owner's. */
const chain = (o: { pulse: boolean; sent?: Record<string, number>; cast?: number }): Net => {
  const keys = ['owner', ...Object.keys(o.sent ?? {})],
    values: Record<string, (...k: any[]) => unknown> = {
      pulses: (n) =>
        o.pulse && n === closes(round)
          ? { round: n, randomness: '0x' + saved[n].randomness, signature: '0x' + saved[n].signature }
          : null,
      subnetworkN: () => keys.length,
      subnetOwnerHotkey: () => 'owner',
      keys: (_n, uid) => keys[uid],
      revealedCommitments: (_n, who) =>
        o.sent?.[who] === undefined
          ? []
          : pack([list], round, who).map((b) => ['0x' + b.toString('hex'), 1]),
      lastCommitment: (_n, who) => o.sent![who],
      lastUpdate: () => [o.cast ?? 0],
    },
    was = async (_b: number, _s: string, item: string, ...k: unknown[]) => values[item]!(...k)
  return {
    was,
    get: (s, i, ...k) => was(HEAD, s, i, ...k),
    head: async () => HEAD,
    madeAt: async (b) => START + b * 12,
    send: async () => 'ok',
    encode: () => new Uint8Array(),
  }
}
const start: Collection = { round: round - 1, lists: [], reports: [], fixed: [] }
test('a round whose random number never came pays nobody, and the next rounds go on', async () => {
  const net = chain({ pulse: false, sent: { ann: block(closeTime(round) - 600) } }),
    g = (await gather(net, NET, round))!
  assert.deepEqual([g.number, g.entries, g.owner], ['', [], 0])
  const never = async () => {
      throw new Error('nothing to play, so no code is needed')
    },
    after = await catchUp(start, { net, netuid: NET, to: round, code: never, releases: never, seconds: 1 })
  assert.deepEqual(after, { ...start, round })
  const nothing = { quota: 8, tries: 40, places: 1, paid: [], known: [], missed: [], shares: [], void: [], alarms: [], release: null },
    code = { name: 'v603', sha256: '', file: '' },
    record = publicRecord(round, g, nothing, code, start, { uids: [0], values: [65535], answer: 'ok' })
  assert.deepEqual((await replay(record, 1)).map((c) => c.ok), [true])
  assert.deepEqual((await replay({ ...record, vote: { ...record.vote, uids: [3] } }, 1)).map((c) => c.ok), [false])
})
test('sending in the first minutes, while validators still read the last round, wins nothing', async () => {
  const opened = closeTime(round - 1),
    quiet = block(opened + QUIET),
    order = async (sent: Record<string, number>) =>
      (await gather(chain({ pulse: true, sent }), NET, round))!.entries
        .sort((a, b) => a.index - b.index)
        .map((e) => [e.hotkey, e.block] as const),
    rushed = await order({ ann: block(opened + 250), bob: quiet })
  assert.ok(rushed.every(([, b]) => b === quiet), 'both count as sent at the same moment')
  assert.deepEqual(await order({ ann: quiet, bob: block(opened + 250) }), rushed, 'the random number decides, not the rush')
  assert.equal((await order({ ann: quiet + 9, bob: quiet + 5 }))[0]![0], 'bob', 'after that the first is the first')
})
test('a round our validator never voted on is written down as missed, and the log goes on', async () => {
  const net = chain({ pulse: false, cast: block(closeTime(round)) - 5 })
  assert.equal(await votedFor(net, NET, round), 'none')
  assert.equal(await votedFor(net, NET, round + 2), null, 'too early to say')
  const line = {
    round,
    checked: '',
    agrees: false,
    entries: 1,
    hidden: 0,
    caught: [],
    collection: '',
    vote: null,
  } satisfies Awaited<ReturnType<typeof check>>
  assert.equal(linesOf(append('', line)).at(-1)!.vote, null)
})
test('however long our validator has been off, the last round it voted on is the one to check', async () => {
  assert.equal(await lastVoted(chain({ pulse: true, cast: block(readTime(round)) + 20 }), NET), round)
  assert.equal(await lastVoted(chain({ pulse: true, cast: block(readTime(round - 40)) + 20 }), NET), round - 40)
})
test('an old list is recognised with other people, other amounts, or a step added or left out', () => {
  const l = (...actions: string[]): List => actions.flatMap((a, i): List => [['Eve', a, i], ['wait', 1]]),
    old = [l('a.x', 'a.y'), l('a.y', 'a.x'), l('a.x', 'a.y', 'a.z'), l('b.b')]
  assert.deepEqual(relatedTo(l('a.x', 'a.n', 'a.y'), old), [old[1], old[0]], 'also with its steps swapped')
  assert.deepEqual(relatedTo([['Dave', 'a.x', 99], ['Dave', 'a.y', 98]], old), [old[1], old[0], old[2]])
  assert.deepEqual(relatedTo(l('a.x', 'a.x'), old), [], 'one step does not stand for two')
  assert.deepEqual(related([l('b.b', 'a.x', 'a.y'), 'junk' as any], old), [old[0], old[1], old[3]])
  assert.deepEqual(relatedTo([['wait', 1]], old), [])
})
test('an entry full of nonsense does not stop the record of the round', () => {
  const odd: unknown[] = [[['Alice', { toString: null }]], [[]], [null], null, 7, 'x', [['Alice', ['a.x']]], { found: 1 }],
    a = { quota: 8, tries: 40, places: 1, paid: [], known: [], missed: [], shares: [] as [number, number][], alarms: [], release: null },
    g = {
      entries: [{ uid: 1, hotkey: 'ann', block: 1, index: 0, lists: odd }],
      void: [],
      number: '',
      signature: '',
      owner: 0,
      hotkeys: new Map([[1, 'ann']]),
    } as unknown as Parameters<typeof publicRecord>[1],
    dropped = [{ list, by: 'bob', round: 1 }],
    record = (bad: number[]) =>
      publicRecord(
        round,
        g,
        { ...a, void: bad.map((n) => ({ miner: 1, list: n, why: 'not a list' })) },
        { name: 'v603', sha256: '', file: '' },
        { ...start, dropped },
        { uids: [0], values: [65535], answer: 'ok' },
      )
  assert.deepEqual(record([]).dropped, [])
  assert.ok(record(odd.map((_, i) => i)).entries[0]!.lists.every((l) => typeof (l as any).sealed === 'string'))
})
test('a release counts in the round it goes live, and only then', () => {
  const code = (version: number) => ({ name: `v${version}`, version, sha256: '', file: '', built: null })
  assert.equal(newSince(code(602), code(603))!.version, 602)
  assert.equal(newSince(code(603), code(603)), null)
})
test("the team's public feed of releases is read when GitHub's list does not answer", () => {
  const entry = (name: string, at: string) =>
    `<entry><id>tag:github.com,2008:Repository/608683796/${name}</id><updated>${at}</updated><title>x</title></entry>`
  assert.deepEqual(
    fromFeed(`<feed><updated>2026-12-27T19:21:58Z</updated>${entry('v603', '2026-12-27T20:03:48Z')}${entry('nightly', '2026-12-27T20:03:48Z')}</feed>`),
    [{ name: 'v603', at: Date.parse('2026-12-27T20:03:48Z') / 1000 }],
  )
})
