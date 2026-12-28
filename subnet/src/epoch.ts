/** When will the chain open a locked weight vote? A port of the chain's own schedule (sdk/bittensor-core/src/timelock/epoch_schedule.rs), tested with its vectors. */
export interface Epochs {
  lastEpochBlock: number
  pendingEpochAt: number
  epochIndex: number
  tempo: number
  sinceLastStep: number
  block: number
}
const runs = (s: Epochs, b: number): boolean =>
  s.tempo > 0 &&
  ((s.pendingEpochAt > 0 && b >= s.pendingEpochAt) ||
    s.sinceLastStep > s.tempo ||
    Math.max(0, b - s.lastEpochBlock) >= s.tempo)
const ahead = (s: Epochs, b: number): number => s.epochIndex + (runs(s, b) ? 1 : 0)
function step(s: Epochs, b: number): Epochs {
  const n = { ...s, sinceLastStep: s.sinceLastStep + 1, block: b }
  return runs(n, b) ? { ...n, lastEpochBlock: b, pendingEpochAt: 0, epochIndex: n.epochIndex + 1, sinceLastStep: 0 } : n
}
export function opensAt(head: Epochs, period: number): number {
  if (head.tempo === 0) throw new Error('this subnet has no epochs')
  const sent = head.block + 1
  let s = step(head, sent)
  const target = ahead(s, sent) + period
  for (let b = sent + 1; b <= sent + (period + 1) * 50_400; b++) {
    if (ahead(s, b) === target) return b
    s = step(s, b)
  }
  throw new Error('no epoch in sight')
}
