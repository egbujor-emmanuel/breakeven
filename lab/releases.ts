/** Every specialist list on every recent upgrade. Writes one line per upgrade and list to evidence/releases/. */
import fs from 'node:fs'
import { Runtime } from '../engine/src/runtime.ts'
import { Spec } from '../engine/src/chain.ts'
import { makeWorld } from '../engine/src/world.ts'
import { compare } from '../engine/src/release.ts'
import type { List } from '../engine/src/list.ts'
import { SPECIALISTS } from './specialists.ts'
const load = (v: string) => Spec.load(Runtime.limited(fs.readFileSync(new URL(`../runtimes/${v}.wasm`, import.meta.url)))), dir = new URL('../evidence/releases/', import.meta.url)
fs.mkdirSync(dir, { recursive: true })
const lists: [string, List][] = [['nothing happens', [['wait', 14]]], ...Object.entries(SPECIALISTS).flatMap(([n, s]) => s.seeds.map((l, i) => [`${n} ${i + 1}`, l] as [string, List]))]
for (const pair of process.argv.slice(2)) {
  const [from, to] = pair.split(':') as [string, string], a = await load(from), b = await load(to), t = performance.now()
  try {
    const w = makeWorld(a, true), rows = lists.map(([name, l]) => ({ name, ...compare(w, a, b, l) })), big = (x: bigint) => (x < 0n ? -x : x)
    fs.writeFileSync(new URL(`${from}-${to}.json`, dir), JSON.stringify(rows, (_, v) => (typeof v === 'bigint' ? String(v) : v), 1))
    const most = rows.flatMap((r) => r.changes.map((c) => ({ ...c, name: r.name }))).sort((x, y) => (big(y.after - y.before) > big(x.after - x.before) ? 1 : -1))[0]
    console.log(`${from} -> ${to}: money differs on ${rows.filter((r) => r.changes.length).length}/${rows.length} lists; answers differ on ${rows.filter((r) => r.answers.length).length}; books differ on ${rows.filter((r) => r.books.length).length}; not comparable ${rows.filter((r) => r.stopped).length}; ${((performance.now() - t) / 1000).toFixed(0)}s`)
    if (most) console.log(`   biggest: ${most.name}: ${most.who} ${most.what} ${Number(most.before) / 1e9} -> ${Number(most.after) / 1e9}`)
    for (const r of rows.filter((x) => x.answers.length || x.stopped).slice(0, 4)) console.log('  ', r.name, r.stopped ?? JSON.stringify(r.answers))
    const k = rows.find((r) => r.books.length); if (k) console.log('   books:', k.name, k.books.map((x) => `${x.book} ${x.before} -> ${x.after}`).join(', '))
  } catch (e: any) { console.log(`${pair} failed: ${e.message.slice(0, 200)}`) }
}
