/** The outside check: Bittensor's own released code (v603) must open what we lock. Pulses are real ones from drand. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lock, open, realPulse, ROOM, roundAt, timeOf } from '../src/lock.ts'
import { makeWorld } from '../../engine/src/world.ts'
import { toKey } from '../../engine/src/store.ts'
import { compactStripLength } from '@polkadot/util'
import { spec as load } from '../../engine/test/kit.ts'
import pulses from './pulses.json' with { type: 'json' }
const hex = (h: string) => new Uint8Array(Buffer.from(h, 'hex')),
  [a, b] = pulses as [any, any]

test('opens with the right public number and no other', () => {
  const m = Buffer.from('hello, round 1000'),
    l = lock(m, a.round)
  assert.deepEqual(open(l, hex(a.signature)), m)
  assert.throws(() => open(l, hex(b.signature)), /wrong round/)
})
test("a full message still fits the chain's 1,024 bytes", () =>
  assert.equal(lock(new Uint8Array(ROOM).fill(7), 5).length, 1024))
test('a changed byte anywhere is refused', () => {
  const l = lock(Buffer.from('money'), a.round)
  for (const i of [100, 110, 150, l.length - 60]) {
    const bad = Buffer.from(l)
    bad[i]! ^= 1
    assert.throws(() => open(bad, hex(a.signature)), `byte ${i}`)
  }
})
test('only numbers signed by drand count', () => {
  assert.ok(realPulse(a.round, hex(a.signature), hex(a.randomness)))
  assert.ok(!realPulse(b.round, hex(a.signature), hex(a.randomness)))
  assert.ok(!realPulse(a.round, hex(a.signature), hex(b.randomness)))
})
test('round and time convert both ways', () => {
  assert.equal(timeOf(roundAt(1_800_000_000)), 1_800_000_000 + ((((1_692_803_367 - 1_800_000_000) % 3) + 3) % 3))
  assert.ok(timeOf(roundAt(1_800_000_001)) >= 1_800_000_001)
})
test("Bittensor's own v603 code keeps the entry shut, then opens it when the number arrives", async () => {
  const spec = await load('v603'),
    c = makeWorld(spec),
    tx = spec.api.tx as any,
    q = spec.api.query as any,
    m = Buffer.from('["Eve sends an entry"]')
  const set = tx.commitments.setCommitment(2, {
    fields: [{ TimelockEncrypted: { encrypted: '0x' + lock(m, a.round).toString('hex'), revealRound: a.round } }],
  })
  assert.deepEqual(c.block([['Eve_hk', set]]), ['ok'])
  const seen = () =>
    JSON.parse(JSON.stringify(c.read('commitments', 'revealedCommitments', 2, spec.address('Eve_hk')) as any))
  c.block()
  assert.ok(!seen()?.length)
  const pulse = spec.reg.createType(spec.reg.createLookupType(q.drand.pulses.meta.type.asMap.value) as any, {
    round: a.round,
    randomness: '0x' + a.randomness,
    signature: '0x' + a.signature,
  }) as any
  c.store.set(toKey(compactStripLength(q.drand.pulses(a.round))[1]), pulse.toU8a())
  c.block()
  const got = Buffer.from(seen()[0][0].slice(2), 'hex')
  assert.equal(got.subarray(-m.length).toString(), m.toString())
})
