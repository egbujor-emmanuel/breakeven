/** Serves dist with the same headers the host will send: node scripts/serve.mjs */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
const dist = fileURLToPath(new URL('../dist', import.meta.url)), TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', wasm: 'application/wasm', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', webmanifest: 'application/manifest+json' }, rules = []
for (const l of fs.readFileSync(path.join(dist, '_headers'), 'utf8').split('\n')) if (/^\S/.test(l)) rules.push([l.trim().replace('*', ''), []]); else if (l.trim()) { const i = l.indexOf(':'); rules.at(-1)[1].push([l.slice(0, i).trim(), l.slice(i + 1).trim()]) }
const packed = new Map()
http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(dist, u === '/' ? 'index.html' : u); if (!f.startsWith(dist + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return void r.writeHead(404).end()
  for (const [p, hs] of rules) if (u.startsWith(p)) for (const [k, v] of hs) if (k !== 'Strict-Transport-Security') r.setHeader(k, v)
  const ext = f.split('.').pop(); r.setHeader('content-type', TYPES[ext] ?? 'application/octet-stream')
  if (/html|js|css|svg|txt|wasm|webmanifest/.test(ext)) { const k = f + fs.statSync(f).mtimeMs; if (!packed.has(k)) packed.set(k, gzipSync(fs.readFileSync(f), { level: 5 })); r.setHeader('content-encoding', 'gzip'); return void r.end(packed.get(k)) }
  fs.createReadStream(f).pipe(r)
}).listen(4174, '127.0.0.1')
