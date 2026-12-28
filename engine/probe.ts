import fs from 'node:fs'
import { Runtime } from './src/runtime.ts'
import { Spec } from './src/chain.ts'
import { makeWorld } from './src/world.ts'
import { judge } from './src/judge.ts'
import { checkList } from './src/list.ts'
import { SPECIALISTS } from '../lab/specialists.ts'
const T0 = Date.now(); const spec = await Spec.load(Runtime.limited(fs.readFileSync('../runtimes/v603.wasm'))), w = makeWorld(spec)
for (const [n, s] of Object.entries(SPECIALISTS).filter(([n]) => !process.argv[2] || n === process.argv[2])) s.seeds.forEach((l, i) => { try { const v = judge(w, checkList(spec, l)); console.log(n, i, v.why ?? '-', v.ms.toFixed(0), v.told.map((t) => t.answer).join(' | '), v.gaps.length ? JSON.stringify(v.gaps) : '') } catch (e: any) { console.log(n, i, 'ERR', e.message.slice(0, 200)) } })
