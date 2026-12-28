/** Saves the practice network for each old release, and refuses to save one that behaves differently from a fresh one. */
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { makeWorld } from '../../engine/src/world.ts'
import { play, type List } from '../../engine/src/list.ts'
import { holdings } from '../../engine/src/rules.ts'
import { spec as load } from '../../engine/test/kit.ts'
import { pack, unpack } from '../src/snapshot.ts'
const LIST: List = [['Dave', 'subtensorModule.addStake', '@Dave_hk', 2, 50_000_000_000], ['wait', 14], ['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 20_000_000_000], ['wait', 1]]
const dir = new URL('../public/worlds/', import.meta.url); fs.mkdirSync(dir, { recursive: true })
for (const v of process.argv.slice(2)) {
  const s = await load(v), w = makeWorld(s, true), b = pack(w), a = w.fork(), c = unpack(s, b).fork()
  assert.deepEqual(play(c, LIST), play(a, LIST)); assert.deepEqual(holdings(c), holdings(a)); assert.deepEqual([...c.store.entries()].sort(), [...a.store.entries()].sort())
  fs.writeFileSync(new URL(`${v}.bin`, dir), b); console.log(v, b.length, 'bytes, same as a fresh one')
}
