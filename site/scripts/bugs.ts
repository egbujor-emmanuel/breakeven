/** Which hidden bugs does each starting list really catch? Each one is planted in the real v603 code and played. Usage: node site/scripts/bugs.ts <part> <parts> */
import fs from 'node:fs'
import { makeWorld } from '../../engine/src/world.ts'
import { Hideout } from '../../engine/src/planted.ts'
import { compare } from '../../engine/src/release.ts'
import { spec as load, wasm } from '../../engine/test/kit.ts'
const TRIES = 10, KEEP = 3, [part, parts] = process.argv.slice(2).map(Number) as [number, number]
const root = new URL('../../', import.meta.url), lists = JSON.parse(fs.readFileSync(new URL('corpus/lists.json', root), 'utf8')) as { name: string; list: any }[]
const spec = await load('v603'), world = makeWorld(spec, true), hide = new Hideout(spec, wasm('v603')), out = new URL(`site/scripts/bugs-${part}.jsonl`, root)
fs.writeFileSync(out, '')
for (const [i, { name, list }] of lists.entries()) {
  if (i % parts !== part) continue
  const t = Date.now(), felt = [...hide.felt(world, list)].sort((a, b) => a - b), caught: object[] = []
  for (let k = 0; k < TRIES && caught.length < KEEP && felt.length; k++) {
    const id = felt[Math.floor(((k + 0.5) * felt.length) / TRIES)]!, s = performance.now(), r = compare(world, spec, hide.planted(id), list), ms = Math.round(performance.now() - s), off = r.books.filter((b) => b.after !== 0n)
    if (r.outcome === 'both' && off.length && ms < 4000) caught.push({ id, site: hide.sites[id], books: off.map((b) => [b.book, String(b.after)]), ms })
  }
  fs.appendFileSync(out, JSON.stringify({ name, felt: felt.length, caught }) + '\n'); console.log(name, felt.length, caught.length, Date.now() - t)
}
