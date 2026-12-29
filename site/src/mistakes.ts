/** The hidden mistakes in everyday words. */
export const SWAP: Record<string, string> = { 'add became subtract': 'a plus into a minus', 'subtract became add': 'a minus into a plus', 'multiply became add': 'a times into a plus', 'less-than became at-most': '“less than” into “at most”', 'at-most became less-than': '“at most” into “less than”', 'more-than became at-least': '“more than” into “at least”', 'at-least became more-than': '“at least” into “more than”', 'equal became different': '“is the same” into “is different”', 'different became equal': '“is different” into “is the same”' }
/** The last part of a long code name: the part a reader can look up. */
export const partOf = (name: string): string => name.split('::').pop() ?? name
export const changed = (kind: string, part: string): string => `We had turned ${SWAP[kind] ?? kind} in the part of the code called “${part}”.`
/** What happened to a hidden mistake in its round. */
export type Fate = 'paid' | 'known' | 'missed'
export interface Mistake { fate: Fate; part: string; kind: string; miner?: number }
export const FATES: readonly (readonly [Fate, string])[] = [['paid', 'Caught by a miner, and paid'], ['known', 'Already caught by the public collection'], ['missed', 'Caught by nobody']]
export const tell = (m: Mistake): string => `${m.fate === 'paid' ? `Caught by miner ${m.miner}, and paid` : m.fate === 'known' ? 'Already caught by the public collection, so nobody is paid' : 'Caught by nobody'}. ${changed(m.kind, m.part)}`
