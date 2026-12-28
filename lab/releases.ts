/** The report with only the lists we started with, to see what miners' lists add: node lab/releases.ts v600:v601. The full report is `npm run compare`. */
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { check } from '../engine/src/cli.ts'
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url)),
  lists = JSON.parse(fs.readFileSync(at('../corpus/lists.json'), 'utf8'))
for (const pair of process.argv.slice(2)) {
  const [from, to] = pair.split(':'),
    { text } = await check(at(`../runtimes/${from}.wasm`), at(`../runtimes/${to}.wasm`), lists)
  fs.writeFileSync(at(`../evidence/releases/${from}-${to}-our-lists-only.txt`), text)
  console.log(text)
}
