import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { byAction, readReport, split } from '../src/readReport.ts'

const DIR = new URL('../public/reports/', import.meta.url), read = (f: string) => fs.readFileSync(new URL(f, DIR), 'utf8')

test('no line of any saved report is lost', () => {
  for (const f of fs.readdirSync(DIR)) {
    const text = read(f), r = readReport(text), kept = [r.verdict, ...r.summary, ...r.books, ...r.quiet, ...r.rest].length + r.answers.length + (r.answers.length ? 1 : 0) + r.moved.reduce((n, m) => n + 1 + m.steps.length + (m.rows.length > 1 ? m.rows.length : 0), 0)
    const lines = text.split('\n').slice(1).filter((l) => l.trim() && !/^(Do the books|Whose money)/.test(l)).length
    assert.equal(kept, lines, f)
  }
})
test('a refused loan is told as one, with every amount that moved, who found it and the way to see it', () => {
  const [loan, , fee] = readReport(read('v600-v601.txt')).moved
  assert.deepEqual({ ...loan, steps: loan!.steps.length }, { title: 'Dave is refused step 2, which the old release allowed', rows: [
    { what: 'coins held in a loan on subnet 2', before: '30.174929065', after: '0' }, { what: 'stake on subnet 2 with Dave', before: '294.775798503', after: '324.775798503' }, { what: 'TAO borrowed on subnet 2', before: '12', after: '0' },
  ], found: { miner: '5HEBHz', round: 19571 }, steps: 2 })
  assert.deepEqual([fee!.title, fee!.rows.length, fee!.rows[0]!.before], ['Dave ends with 0.00016625 less', 1, '997,097.503534467'])
  const ours = readReport('a -> b\nv\n\nWhose money changes?\n  Dave ends with 1 less: TAO in the wallet, 2 -> 1. Shortest way to see it:\n    1. Dave stakes\n').moved[0]
  assert.deepEqual([ours!.rows[0]!.after, ours!.found, ours!.steps], ['1', null, ['Dave stakes']])
})
test('an action the new release refuses is told once, with every reason', () => {
  const rows = byAction(readReport(read('v600-v601.txt')).answers)
  assert.equal(rows.length, 1)
  assert.match(rows[0]!.what, /^Dave borrows 12 TAO/)
  assert.deepEqual([rows[0]!.before, rows[0]!.after, rows[0]!.found?.miner], ['allowed', 'refused: coverage not met, or insufficient stake', '5HEBHz'])
})
test('a repaired book and a quiet drift are both told', () => {
  const r = readReport(read('v507-v508.txt')); assert.equal(r.books.length, 3); assert.match(r.quiet[0]!, /nobody doing anything/); assert.equal(r.moved[0]!.steps.length, 3)
})
test('when nobody’s money changes there is nothing to compare', () => {
  const r = readReport(read('v602-v603.txt')); assert.deepEqual(r.moved, []); assert.deepEqual(r.quiet, ['Nobody\'s.'])
})
test('a release that breaks the books still says so', () => {
  const r = readReport('a -> b\nASK FIRST. On the new release the money does not add up.\n\nPlayed 2 lists.\n\nDo the books balance on the new release?\n  No. subnet 2 is out by 30 (borrow).\n\nWhose money changes?\n  Nobody\'s.\n')
  assert.match(r.verdict, /^ASK FIRST/); assert.deepEqual(r.books, ['No. subnet 2 is out by 30 (borrow).'])
})
test('two amounts part at the first digit that differs', () => { assert.deepEqual(split('997,097.504813477', '997,097.504769727'), ['997,097.504', '813477', '769727']); assert.deepEqual(split('5', '5'), ['5', '', '']) })
