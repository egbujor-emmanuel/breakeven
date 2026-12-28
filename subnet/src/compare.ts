/** The page a keyholder reads before signing. npm run compare -- <old.wasm> <new.wasm> [--json file]
 *  Exit code 0: the books balance. 2: ask before signing.
 *  It plays our lists and every list miners have sent. Those come from strangers and this may be a keyholder's own computer, so they only ever run inside locked-down players. */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { unpack } from '../../engine/src/cli.ts'
import type { Named, Report, Side } from '../../engine/src/report.ts'
import { CODE, read, ROOT, newestCollection } from './disk.ts'
import { thaw } from './frozen.ts'
import { spare, Team } from './sandbox.ts'

const PLAY = 3000
/** Our own lists, then every list in the public collection, each with the miner and round it came from. */
export function everyList(netuid = 809): Named[] {
  const ours = read<Named[]>(path.join(ROOT, 'corpus/lists.json'), []),
    sent = newestCollection(netuid)?.lists.filter((k) => k.by) ?? []
  return [
    ...ours,
    ...sent.map((k, i) => ({
      name: `miners ${i + 1}`,
      list: k.list,
      by: `miner ${k.by!.slice(0, 6)}, round ${k.round}`,
    })),
  ]
}
export async function compareFiles(
  oldFile: string,
  newFile: string,
  lists: readonly Named[],
  players = spare(),
  each: (played: number) => void = () => {},
): Promise<{ r: Report; text: string }> {
  const started = performance.now(),
    from = bring(oldFile),
    to = bring(newFile),
    team = new Team(players, from.file, PLAY),
    pair = { old: from.file, new: to.file }
  try {
    let played = 0
    const rows = await Promise.all(
        lists.map(async (n) => {
          const row = await team.ask('row', { ...pair, list: n.list })
          each(++played)
          return row
        }),
      ),
      sides = { from: from.side, to: to.side },
      done = await team.ask('page', {
        ...pair,
        ...sides,
        lists: [...lists],
        rows,
        started: Date.now() - (performance.now() - started),
      })
    return { r: thaw(done.report) as Report, text: done.text }
  } finally {
    team.stop()
    from.clean()
    to.clean()
  }
}
/** Players may only read the runtimes folder, so a release kept elsewhere is copied there while they work. */
function bring(file: string): { file: string; side: Omit<Side, 'version'>; clean: () => void } {
  const raw = new Uint8Array(fs.readFileSync(file)),
    sha256 = createHash('sha256').update(raw).digest('hex'),
    side = { name: path.basename(file).replace(/\.wasm$/, ''), sha256 },
    code = unpack(raw)
  if (code === raw && path.dirname(path.resolve(file)) === path.resolve(CODE))
    return { file: path.resolve(file), side, clean: () => {} }
  const copy = path.join(CODE, `compare-${process.pid}-${sha256.slice(0, 12)}.wasm`)
  fs.writeFileSync(copy, code)
  return { file: copy, side, clean: () => fs.rmSync(copy, { force: true }) }
}
if (import.meta.main) {
  const { positionals, values } = parseArgs({
      allowPositionals: true,
      options: { json: { type: 'string' }, net: { type: 'string', default: '809' }, players: { type: 'string' } },
    }),
    [a, b] = positionals
  if (!a || !b) {
    console.error('usage: npm run compare -- <old.wasm> <new.wasm> [--json <file>] [--players <number>]')
    process.exit(1)
  }
  const lists = everyList(Number(values.net)),
    show = process.stderr.isTTY
  const { r, text } = await compareFiles(a, b, lists, values.players ? Number(values.players) : undefined, (n) => {
    if (show) process.stderr.write(`\rplayed ${n} of ${lists.length} lists on both releases`)
  })
  if (show) process.stderr.write('\r\x1b[K')
  process.stdout.write(text)
  if (values.json)
    fs.writeFileSync(
      values.json,
      JSON.stringify(r, (_, v) => (typeof v === 'bigint' ? String(v) : v), 1),
    )
  process.exitCode = r.verdict === 'chain stops' || r.verdict === 'books off' ? 2 : 0
}
