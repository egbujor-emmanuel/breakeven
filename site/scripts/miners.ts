/** What each miner sent and caught, from the round records, and what it holds, from the chain: node site/scripts/miners.ts 809 */
import fs from 'node:fs'
import { live } from '../../subnet/src/net.ts'
const net = Number(process.argv[2]), FIRST = 19574, URL_ = 'wss://test.finney.opentensor.ai:443'
/** Each of our miners searches one corner of the chain. */
const KNOWS: Record<number, string> = { 5: 'staking and locks', 6: 'loans', 7: 'rewards and votes', 8: 'subnets, keys and crowdloans' }
const dir = new URL('../../evidence/testnet/rounds/', import.meta.url), text = fs.readFileSync(new URL('../../evidence/added/result.txt', import.meta.url), 'utf8')
const rounds = fs.readdirSync(dir).map((f) => parseInt(f)).filter((n) => n >= FIRST).sort((a, b) => a - b).map((n) => JSON.parse(fs.readFileSync(new URL(`${n}.json`, dir), 'utf8')))
const all = new Map<string, { uid: number; key: string; knows: string; entries: number; lists: number; caught: number; last: { round: number; block: number } }>()
for (const r of rounds) for (const e of r.entries) {
  const m = all.get(e.hotkey) ?? { uid: e.uid, key: e.hotkey, knows: KNOWS[e.uid] ?? 'everything', entries: 0, lists: 0, caught: 0, last: { round: 0, block: 0 } }
  all.set(e.hotkey, { ...m, entries: m.entries + 1, lists: m.lists + e.lists.length - r.void.filter((v: any) => v.uid === e.uid && v.list !== undefined).length, caught: m.caught + r.paid.filter((p: any) => p.miner === e.uid).length, last: { round: r.round, block: e.block } })
}
const [, caught, start] = /^total: (\d+) caught, (\d+) of them/m.exec(text)!.map(Number), [, reached, places] = /^hiding places reached by the collection after round \d+: (\d+) of (\d+)/m.exec(text)!.map(Number), startLists = Number(/the (\d+) starting lists/.exec(text)![1])
if (caught !== rounds.reduce((n, r) => n + r.paid.length + r.already.length, 0)) throw new Error('measure again first: node lab/added.ts')
const chain = await live(URL_)
try {
  const block = await chain.head(), at = Math.round(await chain.madeAt(block))
  const miners = await Promise.all([...all.values()].sort((a, b) => b.caught - a.caught || b.lists - a.lists).map(async (m) => ({ ...m, holds: String(await chain.was(block, 'subtensorModule', 'totalHotkeyAlpha', m.key, net)) })))
  fs.writeFileSync(new URL('../public/miners.json', import.meta.url), JSON.stringify({ net, block, at, first: FIRST, last: rounds.at(-1).round, caught, start, startLists, reached, places, miners }) + '\n')
  for (const m of miners) console.log(m.uid, m.key.slice(0, 6), m.entries, 'entries', m.lists, 'lists', m.caught, 'caught', m.holds)
} finally { await chain.close() }
