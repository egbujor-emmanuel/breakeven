/** Checks every public number against the file it came from: npm run evidence */
import fs from 'node:fs'
import assert from 'node:assert/strict'
const root = new URL('../', import.meta.url),
  read = (f: string): string => fs.readFileSync(new URL(f, root), 'utf8')
const BLOCK_SECONDS = 12,
  REPLACED = 'v500' // v501 replaced v500 before it was signed
const CHECKS: Record<string, (text: string) => void> = {
  fixed: (t) => {
    const r = JSON.parse(t)
    assert.ok(r.fixed.length > 0)
    assert.ok(r.fixed.every((b: any) => b.after === '0' && b.before !== '0'))
    assert.equal(r.broken.length, 0)
  },
  same: (t) => {
    const r = JSON.parse(t)
    assert.equal(r.verdict, 'same')
    assert.deepEqual([r.found.length, r.broken.length], [0, 0])
  },
  window: (t) => {
    const blocks = [...t.matchAll(/^(v\d+) proposed \d+ live \d+ blocks (\d+)/gm)]
        .filter((m) => m[1] !== REPLACED)
        .map((m) => Number(m[2]))
        .sort((a, b) => a - b),
      minutes = (b: number) => (b * BLOCK_SECONDS) / 60
    assert.equal(blocks.length, 11)
    assert.equal(Math.round(minutes(blocks[5]!)), 22)
    assert.equal(blocks.filter((b) => minutes(b) <= 60).length, 8)
  },
  scale: (t) => {
    const s = (run: string) => Number(new RegExp(`^${run}: (\\d+) s`, 'm').exec(t)![1])
    const each = (s('12 miners, 3 players') - s('4 miners, 3 players')) / 8
    assert.equal(Math.round(each), 23)
    assert.ok((3000 - s('4 miners, 3 players')) / each + 4 > 100)
  },
  rounds: () => {
    const all = Array.from({ length: 8 }, (_, i) => JSON.parse(read(`evidence/testnet/rounds/${19571 + i}.json`))),
      sum = (count: (r: any) => number) => all.reduce((n, r) => n + count(r), 0)
    assert.deepEqual([sum((r) => r.tries), sum((r) => r.paid.length), sum((r) => r.already.length)], [320, 22, 92])
    assert.equal(sum((r) => r.paid.length + r.already.length + r.missed.length), 320)
  },
  tests: (t) => {
    const sum = (word: string) => [...t.matchAll(new RegExp(`^\\w+ ${word} (\\d+)`, 'gm'))].reduce((n, m) => n + Number(m[1]), 0)
    assert.deepEqual([sum('tests'), sum('pass'), sum('fail'), sum('skipped')], [159, 159, 0, 0])
  },
  lighthouse: (t) => assert.deepEqual(Object.values(JSON.parse(t).scores), [100, 100, 100, 100]),
}
let bad = 0
for (const c of JSON.parse(read('evidence/claims.json')) as {
  claim: string
  file: string
  check?: string
  contains?: string[]
  missing?: string[]
}[]) {
  try {
    const t = read(c.file)
    for (const s of c.contains ?? []) assert.ok(t.includes(s), `"${s}" is not in the file`)
    for (const s of c.missing ?? []) assert.ok(!t.includes(s), `"${s}" is in the file`)
    if (c.check) CHECKS[c.check]!(t)
    console.log('ok   ', c.claim)
  } catch (e: any) {
    bad++
    console.log('WRONG', c.claim, '-', e.message.split('\n')[0])
  }
}
process.exit(bad ? 1 : 0)
