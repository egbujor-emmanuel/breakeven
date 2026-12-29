/** Checks every public number against the file it came from: npm run evidence */
import fs from 'node:fs'
import assert from 'node:assert/strict'
const root = new URL('../', import.meta.url),
  read = (f: string): string => fs.readFileSync(new URL(f, root), 'utf8')
const BLOCK_SECONDS = 12,
  FIRST_ROUND = 19571,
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
    assert.equal(Math.round(each), 35)
    assert.ok(Math.abs((3000 - s('4 miners, 3 players')) / each + 4 - 80) < 5)
  },
  rounds: (readme) => {
    const all = fs
        .readdirSync(new URL('evidence/testnet/rounds/', root))
        .map((f) => parseInt(f))
        .filter((n) => n >= FIRST_ROUND)
        .sort((a, b) => a - b)
        .map((n) => JSON.parse(read(`evidence/testnet/rounds/${n}.json`))),
      sum = (count: (r: any) => number) => all.reduce((n, r) => n + count(r), 0),
      hidden = sum((r) => r.paid.length + r.already.length + r.missed.length),
      paid = sum((r) => r.paid.length),
      known = sum((r) => r.already.length)
    assert.deepEqual(all.map((r) => r.round), all.map((_, i) => FIRST_ROUND + i), 'a round is missing')
    assert.ok(all.every((r) => r.paid.length + r.already.length + r.missed.length <= r.tries))
    const line = `in rounds ${FIRST_ROUND} to ${all.at(-1).round} | ${hidden} hidden. Miners were paid for ${paid}, and the public collection already caught ${known} more |`
    assert.ok(readme.includes(line), `the README should say: ${line}`)
  },
  added: (t) => {
    const [caught, start, more] = /^total: (\d+) caught, (\d+) of them .*, (\d+) only/m.exec(t)!.slice(1).map(Number),
      reached = [...t.matchAll(/^hiding places reached by .*: (\d+) of (\d+)/gm)].map((m) => [Number(m[1]), Number(m[2])]),
      readme = read('README.md'),
      page = JSON.parse(read('site/public/miners.json')),
      n = (x: number) => x.toLocaleString('en-US')
    assert.equal(caught! - start!, more)
    assert.ok(readme.includes(`Of ${caught} mistakes caught, our first 20 lists catch ${start}. The other ${more} were caught only`))
    assert.ok(readme.includes(`${n(reached[1]![1]!)} in release 603. All lists together have reached ${n(reached[1]![0]!)}, up from ${n(reached[0]![0]!)}`))
    assert.deepEqual([page.caught, page.start, page.reached, page.places], [caught, start, reached[1]![0], reached[1]![1]])
  },
  tests: (t) => {
    const sum = (word: string) => [...t.matchAll(new RegExp(`^\\w+ ${word} (\\d+)`, 'gm'))].reduce((n, m) => n + Number(m[1]), 0)
    assert.deepEqual([sum('tests'), sum('pass'), sum('fail'), sum('skipped')], [179, 179, 0, 0])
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
