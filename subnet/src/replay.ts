/** Works a finished round out again from its public record, on your own computer. npm run replay -- evidence/testnet/rounds/<round>.json */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath } from 'node:url'
import { realPulse } from './lock.ts'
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
  if (!Array.isArray(r.collection)) {
    check('the record holds the public collection as it was', false)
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
    next = r.waiting && release(r.waiting.file)
  if (!check('the release it was played on is here (if not: npm run releases)', !!live && (!r.waiting || !!next)))
    return done
  const a = await playRound(
      {
        seed: r.drand.randomness,
        quota: r.quota,
        tries: r.tries,
        code: live!,
        known: r.collection,
        entries: r.entries.map((e) => ({ miner: e.uid, block: e.block, index: e.index, lists: e.lists })),
        release: next ? { old: live!, new: next } : null,
      },
      seconds,
    ),
    plain = (v: unknown) => JSON.parse(JSON.stringify(v))
  check(`the same ${a.paid.length} mistakes were caught, by the same miners`, isDeepStrictEqual(plain(a.paid), r.paid))
  check(`the same ${a.missed.length} were missed`, isDeepStrictEqual(a.missed, r.missed))
  const w = toWeights(new Map(a.shares), r.owner)
  check(
    'the vote gives each miner exactly what they earned, and burns the rest',
    isDeepStrictEqual([w.uids, w.values], [r.vote.uids, r.vote.values]),
  )
  return done
}
if (import.meta.main) {
  const file = process.argv[2]
  if (!file) {
    console.error('usage: npm run replay -- <record file>')
    process.exit(1)
  }
  const checks = await replay(JSON.parse(fs.readFileSync(file, 'utf8')), 3000)
  for (const c of checks) console.log(c.ok ? 'ok  ' : 'NO  ', c.what)
  process.exitCode = checks.every((c) => c.ok) ? 0 : 1
}
