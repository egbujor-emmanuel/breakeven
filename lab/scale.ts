/** How long a round takes with more miners and more players. Real entries from the first rounds on subnet 809, each under its own number. node lab/scale.ts 4x1 4x3 8x3 12x3 */
import fs from 'node:fs'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import type { Collection } from '../subnet/src/collection.ts'
import { playRound, type Job } from '../subnet/src/referee.ts'
const at = (p: string) => new URL('../' + p, import.meta.url),
  rounds = [19570, 19568, 19567].map((n) =>
    JSON.parse(fs.readFileSync(at(`evidence/testnet/rounds/${n}.json`), 'utf8')),
  )
const all = rounds
  .flatMap((r) => r.entries.map((e: any) => e.lists))
  .map((lists, i) => ({ miner: i + 1, block: i + 1, index: 0, lists })) as Job['entries']
const known = (JSON.parse(fs.readFileSync(at('corpus/collection.json'), 'utf8')) as Collection).lists.map((k) => k.list)
console.log(`the collection holds ${known.length} lists`)
console.log(`${os.cpus()[0]!.model.trim()}, ${os.availableParallelism()} cores`)
for (const run of process.argv.slice(2)) {
  const [miners, players] = run.split('x').map(Number) as [number, number],
    t = Date.now()
  const a = await playRound(
    {
      seed: rounds[0].drand.randomness,
      quota: 8,
      tries: 40,
      code: fileURLToPath(at('runtimes/v603.wasm')),
      known,
      entries: all.slice(0, miners),
    },
    3000,
    players,
  )
  console.log(
    `${miners} miners, ${players} players: ${Math.round((Date.now() - t) / 1000)} s, ${a.paid.length} caught of ${a.paid.length + a.missed.length} hidden`,
  )
}
