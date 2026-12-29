/** What miners added: of the mistakes their lists caught, how many would the lists the subnet began with have caught on their own?
 *  Every place is broken again in a copy of the real code, and only the starting lists are played on it.
 *  node lab/added.ts            adds the rounds that evidence/added/result.txt does not have yet
 *  node lab/added.ts --all      works every round out again */
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { List } from '../engine/src/list.ts'
import { Player, type Truth } from '../subnet/src/player.ts'
const FIRST = 19574, // the first round under all the rules in use today
  at = (p: string) => new URL('../' + p, import.meta.url),
  read = (p: string) => JSON.parse(fs.readFileSync(at(p), 'utf8')),
  rounds = fs
    .readdirSync(at('evidence/testnet/rounds/'))
    .map((f) => parseInt(f))
    .filter((n) => n >= FIRST)
    .sort((a, b) => a - b)
    .map((n) => read(`evidence/testnet/rounds/${n}.json`)),
  start = (read('corpus/lists.json') as { list: List }[]).map((x) => x.list),
  player = new Player(),
  { places } = await player.open({ code: fileURLToPath(at('runtimes/v603.wasm')) }),
  reach = start.map((list) => new Set(player.felt({ list }))),
  truth = start.map((): Truth | null => null)
if (rounds.some((r) => r.code.name !== 'v603' || r.places !== places)) throw new Error('a round was played on other code')
const caughtBefore = (place: number): boolean =>
  start.some((list, i) => {
    if (!reach[i]!.has(place)) return false
    const a = player.catch({ place, list, truth: truth[i]! })
    truth[i] = a.truth
    return a.caught
  })
const saved = process.argv.includes('--all') ? '' : fs.readFileSync(at('evidence/added/result.txt'), 'utf8')
let all = 0,
  before = 0
const once = new Map<number, boolean>()
for (const r of rounds) {
  const places: number[] = [...r.paid.map((p: { place: number }) => p.place), ...r.already]
  const had = new RegExp(`^round ${r.round}: miners' lists caught ${places.length}, the ${start.length} starting lists alone catch (\\d+) `, 'm').exec(saved)
  let n = had ? Number(had[1]) : 0
  for (const p of had ? [] : places) {
    if (!once.has(p)) once.set(p, caughtBefore(p))
    if (once.get(p)) n++
  }
  all += places.length
  before += n
  console.log(`round ${r.round}: miners' lists caught ${places.length}, the ${start.length} starting lists alone catch ${n} of them`)
}
console.log(`total: ${all} caught, ${before} of them by the starting lists, ${all - before} only because miners sent more`)
const reached = new Set(reach.flatMap((s) => [...s])).size
console.log(`hiding places reached by the starting lists: ${reached} of ${places}`)
const now = new Set<number>()
for (const { list } of read('corpus/collection.json').lists as { list: List }[]) for (const p of player.felt({ list })) now.add(p)
console.log(`hiding places reached by the collection after round ${read('corpus/collection.json').round}: ${now.size} of ${places}`)
