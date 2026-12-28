import fs from 'node:fs'
import { Spec } from './src/chain.ts'
import { makeWorld } from './src/world.ts'
import { Hideout } from './src/planted.ts'
import { judge, realHoldings } from './src/judge.ts'
import { actions, randomList, rng } from './src/random.ts'
const wasm = fs.readFileSync('../runtimes/v603.wasm'), spec = await Spec.load(wasm), w = makeWorld(spec), t0 = performance.now(), H = new Hideout(spec, wasm)
console.log('places', H.sites.length, 'hideout ms', (performance.now() - t0).toFixed(0)); const menu = actions(spec); console.log('actions', menu.length)
const r = rng(1), all = new Set<number>(), tally: Record<string, number> = {}; const lists = Array.from({ length: 40 }, () => randomList(r, spec, menu)); let falseAlarms = 0
let t = performance.now(); const seen = lists.map((l) => { const f = H.footprints(w, l); f.seen.forEach((x) => all.add(x)); f.answers.forEach((a) => (tally[a.slice(0, 60)] = (tally[a.slice(0, 60)] ?? 0) + 1)); return f.seen })
console.log('footprints ms/list', ((performance.now() - t) / 40).toFixed(0), 'reached', all.size); console.log(Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 12).join(' ; '))
t = performance.now(); for (const l of lists) { const v = judge(w, l); if (v.caught) { falseAlarms++; if (falseAlarms < 4) console.log('LIVE ALARM', v.why, JSON.stringify(v.gaps), JSON.stringify(l)) } } console.log('live check ms/list', ((performance.now() - t) / 40).toFixed(0), 'alarms on the real code', falseAlarms)
const ids = [...all], tallyWhy: Record<string, number> = {}; let n = 0; const real = lists.map((l) => realHoldings(w, l)); t = performance.now()
const real2 = lists.slice(0, 5).map((l) => judge(w, l, spec, realHoldings(w, l)).why); console.log('same code against itself', real2)
while (performance.now() - t < 50000) { const id = ids[r(ids.length)]!, i = seen.findIndex((s) => s.has(id)); const v = judge(w, lists[i]!, H.planted(id), real[i]); n++; tallyWhy[String(v.why)] = (tallyWhy[String(v.why)] ?? 0) + 1 }
console.log(`hidden bugs tried ${n}:`, JSON.stringify(tallyWhy), `ms each ${((performance.now() - t) / n).toFixed(0)}`)
