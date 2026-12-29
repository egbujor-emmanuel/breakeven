import { useEffect, useState, type KeyboardEvent } from 'react'
import { Board } from './Board.tsx'
import { FATES, tell, type Fate, type Mistake } from './mistakes.ts'
interface Round { round: number; closed: number; miners: number; lists: number; voted: boolean; mistakes: Mistake[] }
interface At { row: number; i: number }
const when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const count = (r: Round, f: Fate): number => r.mistakes.filter((m) => m.fate === f).length
/** Real rounds only. With none to show, the section stays off the page. */
export function Rounds() {
  const [d, setD] = useState<{ net: number; rounds: Round[] } | null>(null), [at, setAt] = useState<At | null>(null)
  useEffect(() => { fetch('/rounds.json').then((r) => (r.ok ? r.json() : null)).then(setD).catch(() => setD(null)) }, [])
  if (!d?.rounds.length) return null
  const rounds = d.rounds, picked = at ? rounds[at.row]?.mistakes[at.i] : undefined
  const move = (e: KeyboardEvent) => {
    const step: Record<string, [number, number]> = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }, by = step[e.key]; if (!by) return
    e.preventDefault(); const now = at ?? { row: 0, i: -1 }, row = Math.min(rounds.length - 1, Math.max(0, now.row + by[0]))
    setAt({ row, i: Math.min(rounds[row]!.mistakes.length - 1, Math.max(0, now.i + by[1])) })
  }
  return <section aria-labelledby="rounds"><h2 id="rounds">The latest rounds on subnet {d.net}</h2>
    <p className="lede">Each square is one mistake we hid in a copy of the real code, on Bittensor’s test network. The four miners and the validator are ours. GitHub’s computers work the rounds out again from the chain alone, compare the result with our vote, and <a href="https://github.com/egbujor-emmanuel/breakeven/blob/record/rounds.jsonl">keep a public record</a>. <a href="https://github.com/egbujor-emmanuel/breakeven/blob/main/subnet/README.md#run-a-miner-or-a-validator">You can do the same</a>.</p>
    <div className="rounds" tabIndex={0} role="group" aria-label="Rounds, newest first. The arrow keys read out each mistake." onKeyDown={move}>
      <table>
        <thead><tr><th scope="col">Closed</th><th scope="col">Mistakes hidden</th><th scope="col">Caught by miners</th><th scope="col">Lists played</th></tr></thead>
        <tbody>{rounds.map((r, row) => <tr key={r.round}><th scope="row">{when.format(r.closed * 1000)}</th>
          <td><Board mistakes={r.mistakes} on={at?.row === row ? at.i : null} onPick={(i) => setAt(i === null ? null : { row, i })} /><span className="visually-hidden">{count(r, 'known')} already caught by the public collection, {count(r, 'missed')} caught by nobody</span></td>
          <td>{r.voted ? `${count(r, 'paid')} of ${r.mistakes.length}` : 'Vote not accepted'}</td><td>{r.lists}</td></tr>)}</tbody>
      </table>
      <div className="key">{picked ? <p aria-live="polite">{tell(picked)}</p> : <ul>{FATES.map(([f, t]) => <li key={f}><span className="board" aria-hidden="true"><i className={f} /></span>{t}</li>)}</ul>}</div>
    </div></section>
}
