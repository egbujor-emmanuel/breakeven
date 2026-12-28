import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { readReport, split } from '../src/readReport.ts'

const DIR = new URL('../public/reports/', import.meta.url), read = (f: string) => fs.readFileSync(new URL(f, DIR), 'utf8')

test('no line of any saved report is lost', () => {
  for (const f of fs.readdirSync(DIR)) {
    const text = read(f), r = readReport(text), kept = [r.verdict, ...r.summary, ...r.books, ...r.quiet, ...r.rest].length + r.moved.reduce((n, m) => n + 1 + m.steps.length, 0)
    const lines = text.split('\n').slice(1).filter((l) => l.trim() && !/^(Do the books|Whose money)/.test(l)).length
    assert.equal(kept, lines, f)
  }
})
test('a changed balance keeps its two amounts, its size and the way to see it', () => {
  const [dave, ferdie] = readReport(read('v600-v601.txt')).moved
  assert.deepEqual(dave, { who: 'Dave', what: 'TAO in the wallet', by: '0.00004375', more: false, before: '997,097.504813477', after: '997,097.504769727', steps: ['Dave locks 9 on subnet 2 with Dave'] })
  assert.equal(ferdie!.steps.length, 1)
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
