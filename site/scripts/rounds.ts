/** The last rounds, from the validator's own public records: node site/scripts/rounds.ts 809 */
import fs from 'node:fs'
const net = Number(process.argv[2]), KEEP = 8, dir = new URL(`../../data/${net}/records/`, import.meta.url)
const rounds = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))).filter((r) => r.entries.length > 0).sort((a, b) => b.round - a.round).slice(0, KEEP)
const out = rounds.map((r) => ({ round: r.round, closed: r.closed, miners: r.entries.length, lists: r.entries.reduce((n: number, e: any) => n + e.lists.length, 0) - r.void.filter((v: any) => v.list !== undefined).length, hidden: r.paid.length + r.missed.length + r.already.length, caught: r.paid.length, by: [...new Set(r.paid.map((p: any) => p.miner))].length, voted: r.vote.answer === 'ok' }))
fs.writeFileSync(new URL('../public/rounds.json', import.meta.url), JSON.stringify({ net, rounds: out }, null, 1) + '\n'); console.log(net, out)
