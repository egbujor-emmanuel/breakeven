import fs from 'node:fs'
import { Runtime } from '../engine/src/runtime.ts'
import { Spec } from '../engine/src/chain.ts'
import { makeWorld } from '../engine/src/world.ts'
import { Hideout } from '../engine/src/planted.ts'
const wasm = fs.readFileSync(new URL('../runtimes/v603.wasm', import.meta.url)),
  spec = await Spec.load(Runtime.limited(wasm)),
  w = makeWorld(spec),
  h = new Hideout(spec, wasm)
const rows = [0, 1, 2].flatMap((p) =>
  fs
    .readFileSync(new URL(`out/score-${p}.jsonl`, import.meta.url), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l)),
)
const es = JSON.parse(fs.readFileSync(new URL('out/crowd-1.json', import.meta.url), 'utf8')).entries.slice(0, 3)
for (const e of es) {
  const t = performance.now(),
    f = h.felt(w, e.list),
    seen = new Set<number>(e.seen)
  console.log(
    'walked',
    seen.size,
    'felt',
    f.size,
    'felt but never walked',
    [...f].filter((x) => !seen.has(x)).length,
    'always-differs places walked but not felt',
    [...seen].filter((x) => /equal became|different became/.test(h.sites[x]!.kind) && !f.has(x)).length,
    (performance.now() - t).toFixed(0) + 'ms',
    'scored bugs felt',
    rows.map((r) => `${r.id}:${f.has(r.id)}`).join(' '),
  )
}
