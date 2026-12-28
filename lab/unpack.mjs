// Official release code -> plain module, after checking it against the team's own published fingerprint.
import fs from 'node:fs'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto'
for (const v of process.argv.slice(2)) {
  const raw = fs.readFileSync(`${v}/subtensor.wasm`), want = JSON.parse(fs.readFileSync(`${v}/subtensor-digest.json`)).sha256, got = '0x' + createHash('sha256').update(raw).digest('hex')
  if (want !== got) throw new Error(`${v}: fingerprint does not match`)
  const out = zlib.zstdDecompressSync(raw.subarray(8)); fs.writeFileSync(`../../breakeven/runtimes/${v}.wasm`, out); console.log(v, 'fingerprint ok', raw.length, '->', out.length)
}
