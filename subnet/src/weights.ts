/** Turns a round's result into the chain's 16-bit weights. What nobody earned goes to the subnet owner's own key, which the chain burns. */
export function toWeights(shares: ReadonlyMap<number, number>, owner: number): { uids: number[]; values: number[] } {
  let given = 0
  for (const [uid, s] of shares) {
    if (!(s >= 0) || !Number.isFinite(s)) throw new Error(`bad share for ${uid}`)
    if (uid !== owner) given += s
  }
  if (given > 1 + 1e-9) throw new Error('shares add up to more than everything')
  const all = [
      ...[...shares].filter(([u, s]) => u !== owner && s > 0),
      [owner, Math.max(0, 1 - given)] as [number, number],
    ]
      .filter(([, s]) => s > 0)
      .sort((a, b) => a[0] - b[0]),
    top = Math.max(...all.map(([, s]) => s))
  return { uids: all.map(([u]) => u), values: all.map(([, s]) => Math.max(1, Math.round((s / top) * 65535))) }
}
