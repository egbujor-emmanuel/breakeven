import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { get } from '../src/get.ts'
const good = Buffer.from('a release'),
  digest = createHash('sha256').update(good).digest('hex')
test('a release that does not match its fingerprint is never saved', async (t) => {
  let body = Buffer.from('a release, altered')
  const server = http.createServer((q, r) =>
    r.end(q.url!.endsWith('.json') ? JSON.stringify({ sha256: '0x' + digest }) : body),
  )
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'breakeven-get-')),
    from = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  t.after(() => {
    server.close()
    fs.rmSync(dir, { recursive: true })
  })
  await assert.rejects(get('v1', dir, from), /does not match/)
  assert.deepEqual(fs.readdirSync(dir), ['v1.digest.json'])
  body = good
  assert.equal(await get('v1', dir, from), 'downloaded')
  assert.deepEqual(fs.readFileSync(path.join(dir, 'v1.wasm')), good)
  assert.equal(await get('v1', dir, from), 'already here')
  await assert.rejects(get('../v1', dir, from), /not a release name/)
  // With the fingerprint of the unpacked file published too, a copy that was changed afterwards is replaced.
  fs.writeFileSync(path.join(dir, 'v2.digest.json'), JSON.stringify({ name: 'v2', sha256: digest, unpacked: digest }))
  fs.writeFileSync(path.join(dir, 'v2.wasm'), 'altered later')
  assert.equal(await get('v2', dir, from), 'downloaded')
  assert.deepEqual(fs.readFileSync(path.join(dir, 'v2.wasm')), good)
})
