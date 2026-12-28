/** Writes the one-page report and its full data for past upgrades: node releases.ts v507:v508 v600:v601 */
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { check } from '../engine/src/cli.ts'
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url)),
  lists = JSON.parse(fs.readFileSync(at('../corpus/lists.json'), 'utf8'))
for (const pair of process.argv.slice(2)) {
  const [from, to] = pair.split(':'),
    { r, text } = await check(at(`../runtimes/${from}.wasm`), at(`../runtimes/${to}.wasm`), lists)
  fs.writeFileSync(at(`../evidence/releases/${from}-${to}.txt`), text)
  fs.writeFileSync(
    at(`../evidence/releases/${from}-${to}.json`),
    JSON.stringify(r, (_, v) => (typeof v === 'bigint' ? String(v) : v), 1),
  )
  console.log(text)
}
