/** The same engine the validators run, inside the visitor's own browser. Nothing they type leaves the page. */
import { Runtime } from '../../engine/src/runtime.ts'
import { Spec, type Chain } from '../../engine/src/chain.ts'
import { compare } from '../../engine/src/release.ts'
import { PATIENCE } from '../../engine/src/judge.ts'
import { BadList } from '../../engine/src/list.ts'
import { plant } from '../../engine/src/wasm.ts'
import { unpack } from './snapshot.ts'
import { PAIRS, type Ask, type Bug, type PairId, type Tell } from './protocol.ts'

const tell = (t: Tell): void => postMessage(t), stage = (text: string): void => tell({ kind: 'stage', text })
interface Loaded { spec: Spec; code: Uint8Array }
const releases = new Map<string, Promise<Loaded>>(), worlds = new Map<string, Promise<Chain>>()
let hidden: { id: number; spec: Spec } | null = null

const once = <T>(m: Map<string, Promise<T>>, k: string, make: () => Promise<T>): Promise<T> => {
  const had = m.get(k); if (had) return had
  const p = make(); m.set(k, p); p.catch(() => m.delete(k)); return p
}
/** Waits before each new try, in milliseconds. A short break in the connection should pass unnoticed. */
const AGAIN = [0, 700, 2500]
async function get(path: string): Promise<Uint8Array> {
  for (const wait of AGAIN) {
    await new Promise((go) => setTimeout(go, wait))
    try { const r = await fetch(path); if (r.ok) return new Uint8Array(await r.arrayBuffer()) } catch { /* no connection: try again, then say so below */ }
  }
  throw new Error('Part of the chain code did not download. Check your connection and play again.')
}
const release = (v: string): Promise<Loaded> => once(releases, v, async () => {
  stage(`Fetching release ${v.slice(1)}`)
  const raw = await get(`/runtimes/${v}.wasm`); stage(`Starting release ${v.slice(1)}`)
  const code = Runtime.limited(raw); return { spec: await Spec.load(code), code: raw }
})
const world = (v: string): Promise<Chain> => once(worlds, v, async () => { const [{ spec }, saved] = await Promise.all([release(v), get(`/worlds/${v}.bin`)]); return unpack(spec, saved) })
async function sides(id: PairId, bug: Bug | null): Promise<{ w: Chain; a: Spec; b: Spec }> {
  const pair = PAIRS.find((p) => p.id === id)!
  // Each release takes about 100 MB once it runs, so only the pair in use is kept. The files themselves stay in the browser's cache.
  for (const m of [releases, worlds]) for (const v of m.keys()) if (v !== pair.old && v !== pair.new) m.delete(v)
  if (id !== 'hidden') hidden = null
  const w = await world(pair.old), a = await release(pair.old)
  if (!bug) return { w, a: a.spec, b: (await release(pair.new)).spec }
  if (hidden?.id !== bug.id) hidden = { id: bug.id, spec: a.spec.withCode(Runtime.limited(plant(a.code, bug))) }
  return { w, a: a.spec, b: hidden.spec }
}
async function handle(m: Ask): Promise<void> {
  if (m.kind === 'ready') { await sides(m.pair, null); return tell({ kind: 'ready', pair: m.pair }) }
  const { w, a, b } = await sides(m.pair, m.pair === 'hidden' ? m.bug : null); stage('Playing your list on both')
  const t = performance.now(), r = compare(w, a, b, m.list, m.pair === 'hidden' ? PATIENCE : Infinity)
  tell({ kind: 'result', id: m.id, result: {
    ...r, ms: performance.now() - t, changes: r.changes.map((c) => ({ ...c, before: String(c.before), after: String(c.after) })),
    books: r.books.map((x) => ({ book: x.book, before: x.before === null ? null : String(x.before), after: String(x.after) })),
  } })
}
// One at a time: a second click waits for the first list to finish.
let line: Promise<void> = Promise.resolve()
addEventListener('message', ({ data }: MessageEvent<Ask>) => {
  line = line.then(() => handle(data)).catch((e: unknown) => {
    const text = e instanceof BadList || e instanceof Error ? e.message : String(e)
    tell({ kind: 'failed', id: data.kind === 'play' ? data.id : null, text })
  })
})
