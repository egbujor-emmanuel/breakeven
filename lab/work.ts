/** How much work can one entry cause? Counts loop turns on the real code for every list ever sent and every list in the collection, against a list that only waits.
 *  node lab/work.ts <records folder> */
import fs from 'node:fs'
import path from 'node:path'
import { Runtime } from '../engine/src/runtime.ts'
import { Spec } from '../engine/src/chain.ts'
import { makeWorld } from '../engine/src/world.ts'
import { lengthOf, play, type List } from '../engine/src/list.ts'
const spec = await Spec.load(
    Runtime.limited(new Uint8Array(fs.readFileSync(new URL('../runtimes/v603.wasm', import.meta.url)))),
  ),
  world = makeWorld(spec, true)
const work = (l: List) => {
  const c = world.fork(),
    t = performance.now()
  play(c, l)
  return { turns: c.work.used, ms: performance.now() - t }
}
const idle =
    work([
      ['wait', 40],
      ['wait', 40],
      ['wait', 40],
    ]).turns / 120,
  seen = new Map<string, List>()
for (const f of fs.readdirSync(process.argv[2]!)) {
  const r = JSON.parse(fs.readFileSync(path.join(process.argv[2]!, f), 'utf8'))
  for (const e of r.entries)
    for (const l of e.lists) if (Array.isArray(l) && lengthOf(l) <= 120) seen.set(JSON.stringify(l), l)
}
const rows = [...seen.values()]
  .map((l) => ({ l, ...work(l) }))
  .map((r) => ({ ...r, per: r.turns / lengthOf(r.l) / idle }))
  .sort((a, b) => b.per - a.per)
console.log(`an idle block: ${Math.round(idle)} turns; ${rows.length} lists`)
for (const r of rows.slice(0, 5))
  console.log(
    `${r.per.toFixed(2)} times an idle block per step, ${Math.round(r.ms)} ms, ${lengthOf(r.l)} long`,
    JSON.stringify(r.l).slice(0, 200),
  )
console.log('middle', rows[rows.length >> 1]!.per.toFixed(2))
