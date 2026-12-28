/** Locks an entry so that nobody, not even its author, can open it before a given public random number is published.
 *  Same scheme the chain itself opens (Boneh-Franklin IBE to a drand quicknet round, then AES-256-GCM), byte for byte. */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { bls12_381 as bls } from '@noble/curves/bls12-381.js'

const G1 = bls.G1.ProjectivePoint,
  G2 = bls.G2.ProjectivePoint,
  R = bls.fields.Fr.ORDER
type P1 = InstanceType<typeof G1>
type P2 = InstanceType<typeof G2>
/** drand quicknet, from https://api.drand.sh/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/info */
const DRAND = G2.fromHex(
  '83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a',
)
const GENESIS = 1_692_803_367,
  PERIOD = 3,
  SUITE = Buffer.from('AES_GCM_'),
  DST = 'BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_'
/** The chain accepts 1,024 bytes per field; this much is left for the message. */
export const ROOM = 1024 - 244

export const roundAt = (seconds: number): number => Math.max(1, Math.ceil((seconds - GENESIS) / PERIOD) + 1)
export const timeOf = (round: number): number => GENESIS + (round - 1) * PERIOD

const sha = (...b: Uint8Array[]): Buffer => {
  const h = createHash('sha256')
  for (const x of b) h.update(x)
  return h.digest()
}
const xor = (a: Uint8Array, b: Uint8Array): Buffer => Buffer.from(a.map((x, i) => x ^ b[i]!))
const u64 = (n: number): Buffer => {
  const b = Buffer.alloc(8)
  b.writeBigUInt64LE(BigInt(n))
  return b
}
const vec = (b: Uint8Array): Buffer => Buffer.concat([u64(b.length), b])
const roundPoint = (round: number): P1 => {
  const be = Buffer.alloc(8)
  be.writeBigUInt64BE(BigInt(round))
  return G1.fromAffine((bls.G1.hashToCurve(sha(be), { DST }) as any).toAffine())
}
/** The pairing's result as the chain writes it: twelve numbers, each 48 bytes, smallest byte first. */
const gt = (f: any): Buffer =>
  Buffer.concat(
    [f.c0, f.c1]
      .flatMap((six: any) => [six.c0, six.c1, six.c2])
      .flatMap((two: any) => [two.c0, two.c1])
      .map((n: bigint) => Buffer.from(n.toString(16).padStart(96, '0'), 'hex').reverse()),
  )
const scalar = (b: Uint8Array): bigint => BigInt('0x' + Buffer.from(b).toString('hex')) % R

export function lock(message: Uint8Array, round: number): Buffer {
  if (!message.length || message.length > ROOM) throw new Error(`a locked message holds 1 to ${ROOM} bytes`)
  const key = randomBytes(32),
    sigma = randomBytes(32),
    r = scalar(sha(sigma, key)),
    nonce = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', key, nonce),
    body = Buffer.concat([c.update(message), c.final(), c.getAuthTag()])
  const v = xor(sigma, sha(gt(bls.pairing(roundPoint(round), DRAND.multiply(r))))),
    w = xor(key, sha(sigma))
  return Buffer.concat([
    G2.BASE.multiply(r).toRawBytes(true),
    vec(v),
    vec(w),
    vec(Buffer.concat([vec(body), vec(nonce)])),
    vec(SUITE),
  ])
}
/** What the chain does once the round's signature exists. Kept here so anyone can check an entry without a node. */
export function open(locked: Uint8Array, signature: Uint8Array): Buffer {
  let at = 0
  const take = (n: number): Buffer => {
    if (at + n > locked.length) throw new Error('locked entry is cut short')
    const b = Buffer.from(locked.subarray(at, at + n))
    at += n
    return b
  }
  const list = (): Buffer => {
    const n = take(8).readBigUInt64LE()
    if (n > BigInt(locked.length)) throw new Error('locked entry is malformed')
    return take(Number(n))
  }
  const u: P2 = G2.fromHex(take(96)),
    v = list(),
    w = list(),
    sealed = list()
  if (v.length !== 32 || w.length !== 32) throw new Error('locked entry is malformed')
  const sigma = xor(v, sha(gt(bls.pairing(G1.fromHex(signature), u)))),
    key = xor(w, sha(sigma))
  if (!G2.BASE.multiply(scalar(sha(sigma, key))).equals(u)) throw new Error('wrong round')
  const n = Number(sealed.readBigUInt64LE()),
    body = sealed.subarray(8, 8 + n),
    nonce = sealed.subarray(16 + n),
    d = createDecipheriv('aes-256-gcm', key, nonce)
  d.setAuthTag(body.subarray(-16))
  return Buffer.concat([d.update(body.subarray(0, -16)), d.final()])
}
/** A public random number is real only if drand signed that round, and the number is the hash of the signature. */
export function realPulse(round: number, signature: Uint8Array, randomness: Uint8Array): boolean {
  if (!sha(signature).equals(Buffer.from(randomness))) return false
  try {
    return bls.fields.Fp12.eql(bls.pairing(G1.fromHex(signature), G2.BASE), bls.pairing(roundPoint(round), DRAND))
  } catch {
    return false
  }
}
