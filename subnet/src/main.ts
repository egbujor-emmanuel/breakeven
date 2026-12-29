/** The command line. npm run miner, npm run validator, npm run collection, npm run watch. */
import path from 'node:path'
import { parseArgs } from 'node:util'
import { closeTime, openRound } from './clock.ts'
import { beginning, catchUp, digest } from './collection.ts'
import { compareFiles, everyList } from './compare.ts'
import { CODE, corpus, newestCollection, read, save, say } from './disk.ts'
import { hunt, sendOnce, type Member } from './mining.ts'
import { live } from './net.ts'
import { validate } from './validating.ts'
import { between, codeAt, waiting } from './watch.ts'

const TEST = 'wss://test.finney.opentensor.ai:443',
  GUARD = '--disable-sigusr1',
  USAGE = `usage:
  npm run miner --      --net <number> --key <hotkey file> --lists <json file> [--search <seconds a round>] [--about <words in action names>]
  npm run miner --      --net <number> --crew <json file: [{key, about, lists}]> --search <seconds each>
  npm run validator --  --net <number> --key <hotkey file> [--players <programs that replay lists at the same time>]
  npm run collection -- --net <number> [--save <file>]     works the public collection out again from the chain, from the subnet's first day
  npm run watch                                            compares a waiting release with the live code`

/** Is a release waiting to be signed? Then play every list we have on both. */
async function watch(): Promise<void> {
  const w = await waiting(CODE)
  say(`live: ${w.live.name}`)
  if (!w.next) return say('no newer official release is waiting')
  console.log((await compareFiles(w.live.file, w.next.file, everyList())).text)
}
/** Anybody can check the collection: no key, nothing taken from us. */
async function collection(netuid: number, file?: string): Promise<void> {
  const net = await live(o.url!)
  try {
    const c = await catchUp(await beginning(net, netuid, corpus()), {
        net,
        netuid,
        to: openRound() - 2,
        code: (n) => codeAt(CODE, closeTime(n)),
        releases: (after, upTo) => between(CODE, after, upTo),
        seconds: 3000,
        each: (c) => say(`round ${c.round}: ${c.lists.length} lists, ${digest(c).slice(0, 12)}`),
      }),
      here = newestCollection(netuid, c.round)
    say(`fingerprint after round ${c.round}: ${digest(c)}`)
    if (here?.round === c.round)
      say(
        digest(here) === digest(c) ? 'the copy on this computer is the same' : 'THE COPY ON THIS COMPUTER IS DIFFERENT',
      )
    if (file) save(path.resolve(file), { netuid, ...c })
  } finally {
    await net.close()
  }
}

const { positionals, values: o } = parseArgs({
    allowPositionals: true,
    options: {
      net: { type: 'string' },
      key: { type: 'string' },
      lists: { type: 'string' },
      search: { type: 'string' },
      about: { type: 'string' },
      crew: { type: 'string' },
      players: { type: 'string' },
      save: { type: 'string' },
      url: { type: 'string', default: TEST },
    },
  }),
  what = positionals[0],
  netuid = Number(o.net)
function need(ok: unknown): void {
  if (ok) return
  console.error(USAGE)
  process.exit(1)
}
if ((what === 'miner' || what === 'validator') && !process.execArgv.includes(GUARD)) {
  console.error(`Start it with npm run ${what}, or add ${GUARD} after node.`)
  console.error('Without it, any program on this computer could switch on the debugger and read the key.')
  process.exit(1)
}
if (what === 'watch') await watch()
else if (what === 'collection') {
  need(netuid > 0)
  await collection(netuid, o.save)
} else if (what === 'miner' && o.search) {
  need(netuid > 0 && (o.key || o.crew) && Number(o.search) > 0)
  const crew = o.crew ? read<Member[]>(o.crew, []) : [{ key: o.key!, about: o.about, lists: o.lists }]
  await hunt(netuid, crew, Number(o.search), o.url!)
} else if (what === 'miner') {
  need(netuid > 0 && o.key && o.lists)
  await sendOnce(netuid, o.key!, o.lists!, o.url!)
} else if (what === 'validator') {
  need(netuid > 0 && o.key)
  await validate(netuid, o.key!, o.url!, o.players ? Number(o.players) : undefined)
} else need(false)
