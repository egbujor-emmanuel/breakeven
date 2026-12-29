/** The three ways a hidden mistake is drawn: paid is solid, already known is hatched, missed is an empty square. */
import type { Fate } from './mistakes.ts'
export const Hatch = ({ id }: { id: string }) => <defs><pattern id={id} width={6} height={6} patternUnits="userSpaceOnUse"><path d="M-1 7L7 -1M-1 1L1 -1M5 7L7 5" stroke="var(--ink)" strokeWidth={1} /></pattern></defs>
export const fillOf = (f: Fate, hatch: string): string => (f === 'paid' ? 'var(--hot)' : f === 'known' ? `url(#${hatch})` : 'var(--paper)')
export const edgeOf = (f: Fate): string => (f === 'paid' ? 'var(--hot)' : f === 'known' ? 'var(--ink)' : 'var(--faint)')
