/** A find in the real code: sealed, told to the team in private, opened after the fix, paid once. The "faulty release" here is the real v603 with one mistake planted in it. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { moneySites } from '../../engine/src/planted.ts'
import type { List } from '../../engine/src/list.ts'
import { plant } from '../../engine/src/wasm.ts'
import { closeTime } from '../src/clock.ts'
import { digest, grow, prove, type Collection } from '../src/collection.ts'
import type { Find } from '../src/finds.ts'
import { notes } from '../src/finds.ts'
import type { Gathered } from '../src/gather.ts'
import { playRound } from '../src/referee.ts'
import { isNote, isOpening, isSealing, SEALS, sealOf, withReports } from '../src/reports.ts'
import { alone, Team } from '../src/sandbox.ts'
import { publicRecord } from '../src/validator.ts'
import type { Code } from '../src/watch.ts'

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url)),
  GOOD = at('../../runtimes/v603.wasm'),
  FAULTY = at(`../../runtimes/test-faulty-${process.pid}.wasm`),
  /** A borrower's 30 coins never come back. */
  MISTAKE = 2087
const wasm = new Uint8Array(fs.readFileSync(GOOD))
fs.writeFileSync(FAULTY, plant(wasm, moneySites(wasm)[MISTAKE]!))
test.after(() => fs.rmSync(FAULTY, { force: true }))

const find = (
    JSON.parse(fs.readFileSync(at('../../corpus/lists.json'), 'utf8')) as { name: string; list: List }[]
  ).find((l) => l.name === 'lending 2')!.list,
  harmless: List = [['wait', 1]],
  SALT = 'ab'.repeat(16)
const SEALED = 100,
  NOW = 105,
  code = (version: number, file: string, built: number | null): Code => ({
    name: `v${version}`,
    version,
    sha256: '',
    file,
    built,
  }),
  faulty = code(602, FAULTY, closeTime(90)),
  fixed = code(603, GOOD, closeTime(SEALED + 2)),
  history = async (round: number) => (round < NOW - 1 ? faulty : fixed)
const known = (o: Partial<Collection> = {}): Collection => ({
  round: NOW - 1,
  lists: [],
  reports: [{ seal: sealOf(find, SALT, 'ann'), by: 'ann', round: SEALED }],
  fixed: [],
  ...o,
})
const round = (...entries: [string, unknown[]][]): Gathered => ({
  number: 'seed',
  signature: '',
  read: 1,
  owner: 0,
  hotkeys: new Map(entries.map(([h], i) => [i + 1, h])),
  entries: entries.map(([hotkey, lists], i) => ({ uid: i + 1, hotkey, block: i, index: i, lists })),
  void: [],
})
const opening = (list: List = find) => ({ found: list, salt: SALT }),
  /** The releases the team has published in this story. 603 has the fix; so have the ones after it. */
  LATER = [fixed, code(604, GOOD, closeTime(SEALED + 30)), code(605, GOOD, closeTime(SEALED + 60))],
  releases = async (after: number, upTo: number) =>
    LATER.filter((r) => r.version > after && r.version <= upTo && r.built !== null),
  proven = (c: Collection, g: Gathered, codes = history) => prove(c, g, codes, releases, 100)

test('a list counts as a find only if it broke the older code and no longer breaks the newer', async () => {
  const ask = (old: string, next: string, list: List) => alone(GOOD, 100, 'fixed', { old, new: next, list })
  assert.deepEqual(await Promise.all([ask(FAULTY, GOOD, find), ask(GOOD, GOOD, find)]), [true, false])
  assert.deepEqual(await Promise.all([ask(FAULTY, FAULTY, find), ask(FAULTY, GOOD, harmless)]), [false, false])
})
test('the miner who sealed a find before the fix is paid for it once', async () => {
  const g = round(['bob', [harmless]], ['ann', [opening()]]),
    paid = await proven(known(), g)
  assert.deepEqual(paid, { by: 'ann', reported: SEALED, round: NOW, version: 603, list: find })
  assert.equal(await proven(known({ fixed: [paid!] }), g), null, 'the same version never pays twice')
  for (const next of LATER.slice(1)) {
    const live = async (r: number) => (r < NOW - 1 ? faulty : next)
    assert.equal(await proven(known({ fixed: [paid!] }), g, live), null, `paid on 603, so not again on ${next.version}`)
    assert.equal((await proven(known(), g, live))?.version, 603, 'opened late, it still counts for the release that fixed it')
  }
})
test('a seal made after the fix was built earns nothing, on that release or on any later one', async () => {
  const late = known({ reports: [{ seal: sealOf(find, SALT, 'ann'), by: 'ann', round: SEALED + 2 }] }),
    mine = round(['ann', [opening()]])
  for (const next of LATER)
    assert.equal(await proven(late, mine, async (r) => (r < NOW - 1 ? faulty : next)), null, next.name)
})
test('nobody else can take a find, and nobody can seal one after reading the fix', async () => {
  const mine = round(['ann', [opening()]])
  assert.equal(await proven(known(), round(['bob', [opening()]])), null, "somebody else's opening")
  assert.equal(await proven(known({ reports: [] }), mine), null, 'never sealed')
  const late = { seal: sealOf(find, SALT, 'ann'), by: 'ann', round: SEALED + 2 }
  assert.equal(await proven(known({ reports: [late] }), mine), null, 'sealed after the fix was built')
  assert.equal(await proven(known(), mine, async () => faulty), null, 'nothing has been fixed yet')
  const nobody = async (r: number) => (r < NOW - 1 ? faulty : { ...fixed, built: null })
  assert.equal(await prove(known(), mine, nobody, async () => [], 100), null, 'not an official release')
})
test('a proven find earns half the round, and seals and openings are never played or kept as lists', async () => {
  const seal = { report: sealOf(harmless, SALT, 'bob') },
    g = round(['bob', [seal, harmless]], ['ann', [opening()]]),
    a = await playRound(
      {
        seed: 'found',
        quota: 2,
        tries: 2,
        code: GOOD,
        known: [],
        entries: g.entries.map((e) => ({ miner: e.uid, block: e.block, index: e.index, lists: e.lists })),
        found: { miner: 2 },
      },
      60,
      1,
      at('./fixtures/fragile.ts'),
    )
  assert.equal(new Map(a.shares).get(2), 0.5)
  assert.ok(a.shares.reduce((n, [, s]) => n + s, 0) <= 1)
  const team = new Team(1, GOOD, 100)
  try {
    await team.open()
    const paid = { by: 'ann', reported: SEALED, round: NOW, version: 603, list: find },
      next = await grow(team, known(), g, paid)
    assert.deepEqual(next.lists, [{ list: harmless, by: 'bob', round: NOW }])
    assert.deepEqual(next.reports.at(-1), { seal: seal.report, by: 'bob', round: NOW })
    assert.deepEqual(next.fixed, [paid])
    assert.notEqual(digest(next), digest({ ...next, fixed: [] }), 'the fingerprint covers finds too')
    const record = (f: typeof paid | null) =>
      JSON.stringify(
        publicRecord(
          NOW,
          g,
          a,
          { name: '', sha256: '', file: '' },
          known(),
          { uids: [], values: [], answer: 'ok' },
          null,
          f,
        ).entries,
      )
    assert.ok(record(paid).includes('openBuyLong') || record(paid).includes('lending'))
    assert.ok(!record(null).includes('lending'), 'a list opened too early is not repeated in our record')
    const unplayed = { ...a, void: [{ miner: 1, list: 1, why: 'the entry is longer than 240 blocks' }] },
      kept = publicRecord(NOW, g, unplayed, { name: '', sha256: '', file: '' }, known(), { uids: [], values: [], answer: 'ok' })
    assert.ok('sealed' in (kept.entries[0]!.lists[1] as object), 'a list nobody played to the end is not repeated either')
  } finally {
    team.stop()
  }
})
test("the miner's program sends the seal first, and the list only after a release has fixed it", async () => {
  const f: Find = { list: find, salt: SALT, version: 602, file: FAULTY },
    chain = (seen: boolean) => (seen ? known() : known({ reports: [] })),
    yes = async () => true,
    no = async () => false
  assert.deepEqual(await notes('ann', [f], chain(false), fixed, yes), [{ report: sealOf(find, SALT, 'ann') }])
  assert.deepEqual(await notes('ann', [f], chain(true), faulty, yes), [], 'the same version is still running')
  assert.deepEqual(await notes('ann', [f], chain(true), fixed, no), [], 'a new version that did not fix it')
  assert.deepEqual(await notes('ann', [f], chain(true), fixed, yes), [opening()])
  const paid = { by: 'ann', reported: SEALED, round: NOW, version: 603, list: find }
  assert.deepEqual(await notes('ann', [f], known({ fixed: [paid] }), LATER[1]!, yes), [], 'paid once, never opened again')
  assert.deepEqual(await notes('ann', [{ ...f, opened: 3 }], chain(true), fixed, yes), [], 'not sent for ever')
})
test('only an exact seal or opening counts as one', () => {
  assert.ok(isSealing({ report: 'a'.repeat(64) }) && isOpening(opening()))
  for (const x of [
    null,
    'x',
    [],
    { report: 'A'.repeat(64) },
    { report: 1 },
    { report: 'a'.repeat(64), more: 1 },
    { found: find },
    { found: 'x', salt: SALT },
  ])
    assert.ok(!isNote(x))
  const many = Array.from({ length: SEALS + 5 }, (_, i) => ({ seal: `${i}`, by: 'ann', round: i }))
  assert.deepEqual(
    withReports([{ seal: 'b', by: 'bob', round: 0 }], many)
      .map((r) => r.seal)
      .slice(0, 2),
    ['b', '5'],
  )
  assert.equal(withReports(many.slice(0, 2), many.slice(0, 2)).length, 2)
})
