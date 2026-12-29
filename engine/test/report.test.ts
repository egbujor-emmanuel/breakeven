import { test } from 'node:test'
import assert from 'node:assert/strict'
import { page, report, shortest, verdict } from '../src/report.ts'
import { coins, sayStep } from '../src/words.ts'
import type { Compared } from '../src/release.ts'
import type { List } from '../src/list.ts'
import { makeWorld } from '../src/world.ts'
import { spec as load } from './kit.ts'
const same: Compared = {
  outcome: 'both',
  why: null,
  changes: [],
  answers: [],
  books: [],
  accepted: [1, 1],
  refused: [],
}
test('the shortest list keeps only the steps that matter', () => {
  const l: List = [
    ['Eve', 'a.x'],
    ['wait', 9],
    ['Dave', 'a.y'],
    ['wait', 5],
    ['Bob', 'a.z'],
  ]
  assert.deepEqual(
    shortest(l, (x) => x.some((s) => s[1] === 'a.y') && x.some((s) => s[0] === 'wait')),
    [
      ['Dave', 'a.y'],
      ['wait', 1],
    ],
  )
  assert.deepEqual(
    shortest(l, (x) => x.length === 5),
    [
      ['Eve', 'a.x'],
      ['wait', 1],
      ['Dave', 'a.y'],
      ['wait', 1],
      ['Bob', 'a.z'],
    ],
  )
})
test('two waits left side by side become one', () => {
  const l: List = [
    ['Eve', 'a.x'],
    ['wait', 1],
    ['Dave', 'a.y'],
    ['wait', 8],
    ['Eve', 'a.z'],
  ]
  const waited = (x: List) => x.reduce((n, s) => n + (s[0] === 'wait' ? Number(s[1]) : 0), 0)
  assert.deepEqual(
    shortest(l, (x) => x[0]?.[1] === 'a.x' && x.at(-1)?.[1] === 'a.z' && waited(x) >= 9),
    [
      ['Eve', 'a.x'],
      ['wait', 9],
      ['Eve', 'a.z'],
    ],
  )
})
test('a wait that matters is halved until it no longer does', () => {
  const l: List = [
    ['Eve', 'a.x'],
    ['wait', 32],
  ]
  assert.deepEqual(
    shortest(l, (x) => x.some((s) => s[0] === 'wait' && Number(s[1]) >= 7)),
    [['wait', 8]],
  )
})
test('a long list is cut in big pieces, so finding the two steps that matter takes few tries', () => {
  const l: List = Array.from({ length: 24 }, (_, i): List[number] => ['Eve', `a.n${i}`])
  let tries = 0
  const short = shortest(l, (x) => (tries++, x.some((s) => s[1] === 'a.n3') && x.some((s) => s[1] === 'a.n17')))
  assert.deepEqual(
    short.map((s) => s[1]),
    ['a.n3', 'a.n17'],
  )
  assert.ok(tries <= 24, `${tries} tries`)
})
test('one bad book or one stopped chain outranks everything else', () => {
  const moved = { ...same, changes: [{ who: 'Dave', what: 'coins', before: 1n, after: 2n }] },
    off = { ...same, books: [{ book: 'coins', before: 0n, after: 1n }] },
    fixed = { ...same, books: [{ book: 'subnet2', before: -138n, after: 0n }] }
  assert.equal(verdict([same, same]), 'same')
  assert.equal(verdict([same, fixed]), 'same')
  assert.equal(verdict([same, moved]), 'money moves')
  assert.equal(verdict([moved, off]), 'books off')
  assert.equal(verdict([off, { ...same, outcome: 'halts new' }]), 'chain stops')
})
test('money is printed exactly', () => {
  for (const [n, s] of [
    [87500n, '0.0000875'],
    [-1n, '-0.000000001'],
    [1234567_000000000n, '1,234,567'],
    [0n, '0'],
    [1500000000n, '1.5'],
  ] as const)
    assert.equal(coins(n), s)
})
test('steps read as sentences, and unknown actions keep their own name', () => {
  assert.equal(
    sayStep(['Dave', 'subtensorModule.lockStake', '@Dave_hk', 2, 9000000000]),
    'Dave locks 9 on subnet 2 with Dave',
  )
  assert.equal(sayStep(['wait', 1]), 'wait 1 block')
  assert.equal(sayStep(['Eve', 'swap.somethingNew', 3]), 'Eve: something new (3)')
})
test('a loan that is now refused is told as a refusal, with everything that moved: the coins stay in the stake, nobody loses them', async () => {
  const [a, b] = await Promise.all([load('v600'), load('v601')]),
    side = (name: string) => ({ name, version: 0, sha256: '' }),
    lists: { name: string; list: List }[] = [
      {
        name: 'the loan',
        list: [
          ['Dave', 'subtensorModule.lockStake', '@Dave_hk', 2, 9000000000],
          ['Dave', 'lending.openBuyLong', 2, 12000000000, 30000000000, '@Dave_hk', 0],
        ],
      },
      {
        name: 'a fee',
        list: [['Alice', 'subtensorModule.swapHotkeyV2', '@Alice_hk', '@Ferdie_h2', null, true]],
      },
    ],
    text = page(report(makeWorld(a, true), a, b, lists), side('v600'), side('v601'), 1, b)
  assert.match(text, /Dave is refused step 2, which the old release allowed\./)
  assert.match(text, /Afterwards, stake on subnet 2 with Dave: 294\.775798503 -> 324\.775798503/)
  assert.match(text, /Afterwards, coins held in a loan on subnet 2: 30\.174929065 -> 0/)
  assert.match(text, /Afterwards, TAO borrowed on subnet 2: 12 -> 0/)
  assert.doesNotMatch(text, /Dave ends with/)
  assert.match(text, /Alice ends with 0\.000275 more: TAO in the wallet, /, 'one amount alone is still told in one line')
})
