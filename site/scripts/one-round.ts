/** One real round for "How a miner earns", from its public record and the entries as they stood locked on the chain: node site/scripts/one-round.ts */
import fs from 'node:fs'
import { hidden } from './hidden.ts'
const read = (p: string) => JSON.parse(fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')), s = read('video/film/data/stage.json').round, r = read(`evidence/testnet/rounds/${s.n}.json`)
const out = { round: r.round, closed: r.closed, number: r.drand.round, random: r.drand.randomness, quota: r.quota, entries: s.entries.map((e: any) => ({ miner: e.uid, lists: e.lists, words: e.words, locked: e.hex })), mistakes: hidden(r) }
fs.writeFileSync(new URL('../src/one-round.json', import.meta.url), JSON.stringify(out, null, 1) + '\n'); console.log(out.round, out.entries.length, 'entries', out.mistakes.length, 'hidden')
