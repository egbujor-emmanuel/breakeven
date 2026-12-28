/** Would the miners' lists alone have shown what a release changed? Plays only lists that miners sent on subnet 809, none of ours.
 *  node lab/miners-only.ts <collection.json> <old.wasm> <new.wasm> [part/parts] */
import fs from 'node:fs'
import type { List } from '../engine/src/list.ts'
import { check } from '../engine/src/cli.ts'
const [file, a, b, part = '0/1'] = process.argv.slice(2) as [string, string, string, string?],
  [n, of] = part.split('/').map(Number) as [number, number]
const ours = new Set(
  (JSON.parse(fs.readFileSync('corpus/lists.json', 'utf8')) as { list: List }[]).map((x) => JSON.stringify(x.list)),
)
const sent = (JSON.parse(fs.readFileSync(file, 'utf8')) as List[])
  .filter((l) => !ours.has(JSON.stringify(l)))
  .map((list, i) => ({ name: `miners' list ${i + 1}`, list }))
  .filter((_, i) => i % of === n)
console.log(`${sent.length} lists from miners`)
console.log((await check(a, b, sent)).text)
