/** One square for each hidden mistake, in the order they stand in the code. */
import type { Mistake } from './mistakes.ts'
interface Props { mistakes: readonly Mistake[]; on?: number | null; shown?: (m: Mistake) => boolean; onPick?: (i: number | null) => void }
export const Board = ({ mistakes, on = null, shown = () => true, onPick }: Props) => <span className="board" aria-hidden="true" onMouseLeave={onPick && (() => onPick(null))}>
  {mistakes.map((m, i) => <i key={i} className={`${shown(m) ? m.fate : 'missed'}${on === i ? ' on' : ''}`} onMouseEnter={onPick && (() => onPick(i))} onClick={onPick && (() => onPick(i))} />)}
</span>
