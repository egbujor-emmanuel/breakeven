/** Adds up the contest. Every side faced the same hidden bugs, so sides are compared bug by bug. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out'),
  sides = ['one', 'copies', 'crowd', 'informed'] as const
type Row = { id: number; fn: string } & Record<
  (typeof sides)[number],
  { tried: number; hit: { miner: number; why: string } | null }
>
const rows: Row[] = [0, 1, 2].flatMap((p) =>
  fs
    .readFileSync(path.join(out, `${process.argv[2] ?? 'score'}-${p}.jsonl`), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l)),
)
if (new Set(rows.map((r) => r.id)).size !== rows.length) throw new Error('a bug was scored twice')
const got = (s: (typeof sides)[number]) => rows.filter((r) => r[s].hit).length
/** Exact two-sided sign test on the bugs only one of the two sides caught. */
function chance(a: number, b: number): number {
  const n = a + b
  let c = 1,
    sum = 0
  for (let k = 0; k <= Math.min(a, b); k++) {
    sum += c
    c = (c * (n - k)) / (k + 1)
  }
  return n ? Math.min(1, (2 * sum) / 2 ** n) : 1
}
console.log(`${rows.length} hidden bugs`)
for (const s of sides) {
  const by: Record<string, number> = {}
  for (const r of rows) if (r[s].hit) by[r[s].hit!.why] = (by[r[s].hit!.why] ?? 0) + 1
  console.log(
    s.padEnd(9),
    'caught',
    String(got(s)).padStart(2),
    JSON.stringify(by),
    s === 'crowd'
      ? 'by miner ' + [0, 1, 2, 3].map((m) => rows.filter((r) => r.crowd.hit?.miner === m).length).join('/')
      : '',
  )
}
for (const [a, b] of [
  ['crowd', 'one'],
  ['crowd', 'copies'],
  ['crowd', 'informed'],
  ['informed', 'one'],
] as const) {
  const x = rows.filter((r) => r[a].hit && !r[b].hit).length,
    y = rows.filter((r) => r[b].hit && !r[a].hit).length
  console.log(`${a} only ${x}, ${b} only ${y}, chance of this if equal ${chance(x, y).toFixed(4)}`)
}
console.log('caught by nobody', rows.filter((r) => sides.every((s) => !r[s].hit)).length)
