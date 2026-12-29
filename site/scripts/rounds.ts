/** The last rounds, from the validator's own public records: node site/scripts/rounds.ts 809 */
import fs from 'node:fs'
import { hidden } from './hidden.ts'
const net = Number(process.argv[2]), KEEP = 14, FIRST = 19571, dir = new URL(`../../evidence/testnet/rounds/`, import.meta.url)
const rounds = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))).filter((r) => r.round >= FIRST && r.entries.length > 0).sort((a, b) => b.round - a.round).slice(0, KEEP)
const out = rounds.map((r) => ({ round: r.round, closed: r.closed, miners: r.entries.length, lists: r.entries.reduce((n: number, e: any) => n + e.lists.length, 0) - r.void.filter((v: any) => v.list !== undefined).length, voted: r.vote.answer === 'ok', mistakes: hidden(r) }))
fs.writeFileSync(new URL('../public/rounds.json', import.meta.url), JSON.stringify({ net, rounds: out }) + '\n'); for (const r of out) console.log(r.round, r.lists, 'lists', r.mistakes.length, 'hidden', r.mistakes.filter((m) => m.fate === 'paid').length, 'paid')
