/** Works a finished round out again from its public record, on your own computer. npm run replay -- evidence/testnet/rounds/<round>.json */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import type { List } from '../../engine/src/list.ts'
import type { Known } from './collection.ts'
import { gather } from './gather.ts'
import { realPulse } from './lock.ts'
import { live, type Net } from './net.ts'
import { playRound } from './referee.ts'
import type { publicRecord } from './validator.ts'
import { toWeights } from './weights.ts'

const CODE = fileURLToPath(new URL('../../runtimes', import.meta.url)),
  hex = (h: string) => new Uint8Array(Buffer.from(h, 'hex'))
const release = (sha: string): string | undefined =>
  fs
    .readdirSync(CODE)
    .map((f) => path.join(CODE, f))
    .find((f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex') === sha)
export interface Check {
  what: string
  ok: boolean
}

/** The checks, in order. It stops at the first one that makes the rest meaningless. */
export async function replay(r: ReturnType<typeof publicRecord>, seconds: number): Promise<Check[]> {
  const done: Check[] = [],
    check = (what: string, ok: boolean) => {
      done.push({ what, ok })
      return ok
    }
  // Rounds before 19574 were saved with a bare row of lists.
  const saved = r.collection as unknown as { lists?: (Known | List)[] } | List[] | undefined,
    known = Array.isArray(saved) ? saved : saved?.lists
  if (!Array.isArray(known)) {
    check('the record holds the public collection as it was', false)
    return done
  }
  if (!r.drand.randomness) {
    check(
      'no random number reached the chain in time, so nobody was paid',
      !r.entries.length && !r.paid.length && isDeepStrictEqual(r.vote.uids, [r.owner]),
    )
    return done
  }
  if (
    !check(
      `random number ${r.drand.round} was signed by drand`,
      realPulse(r.drand.round, hex(r.drand.signature), hex(r.drand.randomness)),
    )
  )
    return done
  if (typeof r.code !== 'object') {
    check('the record is complete enough to replay (rounds before 19571 were saved in an earlier, shorter form)', false)
    return done
  }
  const live = release(r.code.file),
    next = r.waiting && release(r.waiting.file),
    before = r.before && release(r.before.file)
  if (!check('the release it was played on is here (if not: npm run releases)', !!live && (!r.waiting || !!next) && (!r.before || !!before)))
    return done
  const finder = r.found && r.entries.find((e) => e.hotkey === r.found!.by)
  const a = await playRound(
      {
        seed: r.drand.randomness,
        quota: r.quota,
        tries: r.tries,
        code: live!,
        known: known.map((k) => ('list' in k ? k.list : k)),
        dropped: r.dropped ?? [],
        entries: r.entries.map((e) => ({ miner: e.uid, block: e.block, index: e.index, lists: e.lists })),
        release: before ? { old: before, new: live! } : next ? { old: live!, new: next } : null,
        found: finder ? { miner: finder.uid } : null,
      },
      seconds,
    ),
    plain = (v: unknown) => JSON.parse(JSON.stringify(v))
  check(`the same ${a.paid.length} mistakes were caught, by the same miners`, isDeepStrictEqual(plain(a.paid), r.paid))
  // Rounds before 19578 asked the collection first, so they sorted the unpaid ones differently. Which ones they were is the same.
  const unpaid = (missed: number[], known: number[]) => [...missed, ...known].sort((x, y) => x - y)
  check(
    `the same ${a.missed.length + a.known.length} paid nobody`,
    isDeepStrictEqual(unpaid(a.missed, a.known), unpaid(r.missed, r.already)),
  )
  const w = toWeights(new Map(a.shares), r.owner)
  check(
    'the vote gives each miner exactly what they earned, and burns the rest',
    isDeepStrictEqual([w.uids, w.values], [r.vote.uids, r.vote.values]),
  )
  return done
}
/** Is the record what the chain says? Reads the round again at the same block. */
export async function matches(r: ReturnType<typeof publicRecord>, net: Net, netuid: number): Promise<Check[]> {
  const g = await gather(net, netuid, r.round)
  if (!g) return [{ what: 'the chain has reached the end of this round', ok: false }]
  const sha = (l: unknown) => createHash('sha256').update(JSON.stringify(l)).digest('hex'),
    isSealed = (l: unknown): l is { sealed: string } => typeof (l as { sealed?: unknown })?.sealed === 'string',
    print = (l: unknown) => (isSealed(l) ? l.sealed : sha(l)),
    row = (e: { uid: number; hotkey: string; block: number; index: number; lists: unknown[] }) => [
      e.uid,
      e.hotkey,
      e.block,
      e.index,
      e.lists.map(print),
    ]
  return [
    { what: 'the chain holds the same random number', ok: g.number === r.drand.randomness },
    { what: "the subnet's owner is the same", ok: g.owner === r.owner },
    {
      what: `the chain opened the same ${g.entries.length} entries, in the same order`,
      ok: isDeepStrictEqual(g.entries.map(row), r.entries.map(row)),
    },
  ]
}
if (import.meta.main) {
  const { positionals, values } = parseArgs({
      allowPositionals: true,
      options: {
        net: { type: 'string', default: '809' },
        chain: { type: 'boolean' },
        url: { type: 'string', default: 'wss://test.finney.opentensor.ai:443' },
      },
    }),
    file = positionals[0]
  if (!file) {
    console.error(
      'usage: npm run replay -- <record file> [--chain]     --chain also compares the record with the chain',
    )
    process.exit(1)
  }
  const record = JSON.parse(fs.readFileSync(file, 'utf8')),
    checks: Check[] = []
  if (values.chain) {
    const net = await live(values.url!)
    try {
      checks.push(...(await matches(record, net, Number(values.net))))
    } finally {
      await net.close()
    }
  }
  checks.push(...(await replay(record, 3000)))
  for (const c of checks) console.log(c.ok ? 'ok  ' : 'NO  ', c.what)
  process.exitCode = checks.every((c) => c.ok) ? 0 : 1
}
