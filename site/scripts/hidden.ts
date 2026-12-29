/** Names every mistake a round hid, from its record and the real code it was played on. In the order they stand in the code. */
import fs from 'node:fs'
import { moneySites } from '../../engine/src/planted.ts'
import { partOf, type Mistake } from '../src/mistakes.ts'
const code = new Map<string, ReturnType<typeof moneySites>>()
const sites = (name: string) => { if (!code.has(name)) code.set(name, moneySites(new Uint8Array(fs.readFileSync(new URL(`../../runtimes/${name}.wasm`, import.meta.url))))); return code.get(name)! }
export function hidden(r: any): Mistake[] {
  const all = sites(r.code.name ?? 'v603'), at = (place: number, rest: Pick<Mistake, 'fate' | 'miner'>) => ({ place, m: { ...rest, part: partOf(all[place]!.name), kind: all[place]!.kind } })
  if (all.length !== r.places) throw new Error(`round ${r.round} was played on other code: ${r.places} places, not ${all.length}`)
  for (const p of r.paid) if (all[p.place]!.name !== p.where || all[p.place]!.kind !== p.bug) throw new Error(`round ${r.round}: place ${p.place} is not ${p.where}`)
  return [...r.paid.map((p: any) => at(p.place, { fate: 'paid', miner: p.miner })), ...r.already.map((p: number) => at(p, { fate: 'known' })), ...r.missed.map((p: number) => at(p, { fate: 'missed' }))].sort((a, b) => a.place - b.place).map((x) => x.m)
}
