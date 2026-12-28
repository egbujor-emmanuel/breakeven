// Read-only: for each release, how long between the public proposal and the code going live on the main chain.
import { execFileSync } from 'node:child_process'
const url = 'https://archive.chain.opentensor.ai:443', R = 'RaoFoundation/subtensor'
const rpc = async (method, params = []) => { for (let i = 0; ; i++) try { await new Promise((r) => setTimeout(r, 250)); const r = await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(12000) })).json(); if (r.error) throw new Error(r.error.message); return r.result } catch (e) { if (i > 7) throw new Error(method + ": " + e.message); await new Promise((r) => setTimeout(r, 700 * (i + 1))) } }
const hash = (n) => rpc('chain_getBlockHash', [n]), spec = async (n) => (await rpc('state_getRuntimeVersion', [await hash(n)])).specVersion
const head = parseInt((await rpc('chain_getHeader')).number, 16), now = await spec(head); console.log('head', head, 'live version', now)
const tags = process.argv.slice(2)
const one = async (t) => {
  const v = Number(t.slice(1)); let p; try { p = JSON.parse(execFileSync('gh', ['release', 'download', t, '-R', R, '-p', 'pending-release.json', '-O', '-'], { encoding: 'utf8' })).proposal.blockHeight } catch { return console.log(t, 'no proposal file') }
  if (now < v) return console.log(t, 'proposed at', p, 'NOT live yet; waiting', ((head - p) * 12 / 3600).toFixed(1), 'h')
  let lo = p, hi = Math.min(head, p + 60000); if ((await spec(lo)) >= v) return console.log(t, 'already live at proposal?')
  while (hi - lo > 1) { const m = (lo + hi) >> 1; (await spec(m)) >= v ? (hi = m) : (lo = m) }
  console.log(t, 'proposed', p, 'live', hi, 'blocks', hi - p, 'hours', ((hi - p) * 12 / 3600).toFixed(1))
}
await Promise.all([0].map(async (k) => { for (let i = k; i < tags.length; i += 1) await one(tags[i]).catch((e) => console.log(tags[i], "failed:", e.message)) }))
