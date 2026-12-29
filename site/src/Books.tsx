/** The working sheet: the list on the left, then the same books on both versions. The right column stays an empty drawing until the list has been played. */
import { useRef, type ReactNode } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import type { Told } from './explain.ts'
import type { Pair } from './protocol.ts'
/** A long amount may break at its decimal point, never in the middle of the digits. */
const Money = ({ text }: { text: string }) => { const i = text.indexOf('.'); return i < 0 ? text : <>{text.slice(0, i + 1)}<wbr />{text.slice(i + 1)}</> }
const EMPTY = ['TAO in wallets', 'TAO in the pools', 'Subnet 2 coins', 'Subnet 3 coins'].map((label) => ({ label, old: '', new: '', out: [false, false] as const }))
export function Books({ told, pair, turn, children }: { told: Told | null; pair: Pair; turn: number; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null), done = told !== null, lines = told?.lines.length ? told.lines : EMPTY
  useGSAP(() => { if (done && !matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.fromTo('.fill', { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: 'power3.inOut', clearProps: 'transform' }) }, { dependencies: [turn, done], scope: root })
  return <div className={`plate${done ? ' done' : ''}`} ref={root}>
    <div className="list"><p className="colname">The list</p>{children}</div>
    <div className="books"><i className="fill" aria-hidden="true" /><table>
      <caption className="visually-hidden">The books on both versions</caption>
      <thead><tr><th scope="col">The books</th><th scope="col">{pair.oldName}</th><th scope="col">{pair.newName}</th></tr></thead>
      <tbody>{lines.map((l) => <tr key={l.label}><th scope="row">{l.label}</th><td><span className={l.out[0] ? 'out' : undefined}><Money text={l.old} /></span></td><td><span className={l.out[1] ? 'out' : undefined}><Money text={l.new} /></span></td></tr>)}</tbody>
    </table>{told && told.more > 0 && <p className="more">{told.more} more balance{told.more === 1 ? '' : 's'} changed</p>}</div>
  </div>
}
