import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { mnemonicGenerate } from '@polkadot/util-crypto'
import { append, brokenAt, linesOf } from '../src/check.ts'
import { folder, keepSent, sentFor } from '../src/disk.ts'
import { freeze, thaw } from '../src/frozen.ts'
import { hotkey } from '../src/keys.ts'
import { blockAt } from '../src/net.ts'

test('the key file described in the README works, and so does the one Bittensor writes', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'breakeven-')),
    phrase = mnemonicGenerate(),
    file = (o: object) => {
      const f = path.join(dir, `${Object.keys(o).join('-')}.json`)
      fs.writeFileSync(f, JSON.stringify(o))
      return f
    }
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8'),
    shown = /`(\{ "\w+": "twelve words" \})`/.exec(readme)![1]!
  const { address } = await hotkey(file(JSON.parse(shown.replace('twelve words', phrase))))
  for (const name of ['secretPhrase', 'mnemonic'])
    assert.equal((await hotkey(file({ [name]: phrase }))).address, address)
  await assert.rejects(
    hotkey(file({ phrase, ss58Address: '5' })),
    (e: Error) => /belongs to/.test(e.message) && !e.message.includes(phrase),
  )
  await assert.rejects(hotkey(file({ nothing: 1 })), /holds no secret/)
  fs.rmSync(dir, { recursive: true })
})
test('the block at a moment is found even when blocks were missed or came quickly', async () => {
  const made = [0]
  for (let i = 1; i < 400; i++) made.push(made[i - 1]! + (i % 50 === 0 ? 300 : i % 7 === 0 ? 6 : 12))
  const chain = { head: async () => made.length - 1, madeAt: async (b: number) => made[b]! }
  for (const when of [30, 599, 600, 601, 899, 2500, made[398]!, made[399]! - 1]) {
    const b = (await blockAt(chain, when))!
    assert.ok(made[b]! <= when && made[b + 1]! > when, `${when}`)
  }
  assert.equal(await blockAt(chain, made[399]!), null, 'the next block could still be in time')
})
test('a miner that starts again knows which round it already sent an entry for', () => {
  const NOWHERE = 999_999
  assert.equal(sentFor(NOWHERE, '5Eve'), -1)
  keepSent(NOWHERE, '5Eve', 19574)
  assert.equal(sentFor(NOWHERE, '5Eve'), 19574)
  assert.equal(sentFor(NOWHERE, '5Dave'), -1)
  fs.rmSync(folder(NOWHERE), { recursive: true })
})
test('big numbers survive the trip out of a player', () => {
  const v = { a: 12345678901234567890n, b: [-1n, 'n', '12', null, 3] }
  assert.deepEqual(thaw(freeze(v)), v)
})

test('every test the threat model names exists', () => {
  const root = new URL('../../', import.meta.url),
    folders = ['engine/test/', 'subnet/test/', 'site/test/'].filter((d) => fs.existsSync(new URL(d, root))),
    code = folders
      .flatMap((d) => fs.readdirSync(new URL(d, root)).map((f) => new URL(d + f, root)))
      .filter((f) => /\.(ts|tsx|mjs)$/.test(f.pathname))
      .map((f) => fs.readFileSync(f, 'utf8'))
      .join('\n'),
    rows = fs
      .readFileSync(new URL('THREAT_MODEL.md', root), 'utf8')
      .split('\n')
      .filter((l) => /^\| (?!---|Attack|Danger)/.test(l))
  assert.ok(rows.length > 15)
  for (const row of rows) {
    const names = [
      ...row
        .split(' | ')
        .at(-1)!
        .matchAll(/`([^`]+)`/g),
    ].map((m) => m[1]!)
    assert.ok(names.length, `no test named: ${row.slice(0, 80)}`)
    for (const n of names)
      assert.ok(code.includes(n.replace(/^refuses /, '')) || n.endsWith('.ts'), `no such test: ${n}`)
  }
})

test('the public log shows it when a line is changed or dropped', () => {
  const line = (round: number) => ({
      round,
      checked: '',
      agrees: true,
      entries: 4,
      hidden: 30,
      caught: [],
      collection: '',
      vote: { uids: [0], values: [65535] },
    }),
    log = [1, 2, 3].reduce((text, n) => append(text, line(n)), ''),
    rows = log.trimEnd().split('\n')
  assert.equal(brokenAt(log), null)
  assert.deepEqual(
    linesOf(log).map((l) => l.round),
    [1, 2, 3],
  )
  assert.equal(brokenAt(log.replace('"agrees":true', '"agrees":false')), 2)
  assert.equal(brokenAt([rows[0], rows[2]].join('\n')), 3)
})
