/** What the page and the engine say to each other. Plain data only: big numbers travel as text. */
import type { List } from '../../engine/src/list.ts'

export type PairId = 'hidden' | '600-601' | '507-508' | '602-603'
export interface Pair { id: PairId; old: string; new: string; oldName: string; newName: string; label: string }
export const PAIRS: readonly Pair[] = [
  { id: 'hidden', old: 'v603', new: 'v603', oldName: 'Release 603', newName: 'Our copy of 603', label: 'Release 603, and our copy with one mistake hidden in it' },
  { id: '600-601', old: 'v600', new: 'v601', oldName: 'Release 600', newName: 'Release 601', label: 'Releases 600 and 601' },
  { id: '507-508', old: 'v507', new: 'v508', oldName: 'Release 507', newName: 'Release 508', label: 'Releases 507 and 508' },
  { id: '602-603', old: 'v602', new: 'v603', oldName: 'Release 602', newName: 'Release 603', label: 'Releases 602 and 603' },
]
export interface Bug { id: number; fn: number; name: string; at: number; from: number; to: number; kind: string }
export interface Book { book: string; before: string | null; after: string }
export interface Moved { who: string; what: string; before: string; after: string }
export interface Result {
  outcome: 'both' | 'new action' | 'removed action' | 'halts new' | 'halts old' | 'neither'; why: string | null
  books: Book[]; changes: Moved[]; answers: { step: number; before: string; after: string }[]; accepted: [number, number]; refused: { step: number; why: string }[]; ms: number
}
export type Ask = { kind: 'ready'; pair: PairId } | { kind: 'play'; id: number; pair: PairId; bug: Bug | null; list: List }
export type Tell = { kind: 'stage'; text: string } | { kind: 'ready'; pair: PairId } | { kind: 'result'; id: number; result: Result } | { kind: 'failed'; id: number | null; text: string }
