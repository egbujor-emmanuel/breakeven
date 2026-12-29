import { useEffect, useRef, useState } from 'react'
import type { List } from '../../engine/src/list.ts'
import { Beam } from './Beam.tsx'
import { Below } from './Below.tsx'
import { Editor } from './Editor.tsx'
import { CopyButton } from './CopyButton.tsx'
import { explain } from './explain.ts'
import { fromLink, toLink, type Place } from './link.ts'
import { refusal } from './refusals.ts'
import { PAIRS, type Bug, type PairId } from './protocol.ts'
import { useEngine } from './useEngine.ts'
import { Alert } from './Alert.tsx'
import { changed, partOf } from './mistakes.ts'
import pool from './bugs.json'

interface Hidden { list: List; bug: Bug }
const HIDDEN = pool as unknown as readonly Hidden[]
/** Lists that show something on each pair of real releases. */
const SHOWS: Record<Exclude<PairId, 'hidden'>, List> = {
  '600-601': [['Dave', 'subtensorModule.lockStake', '@Dave_hk', 2, 9_000_000_000], ['wait', 7]],
  '507-508': [['Dave', 'subtensorModule.addStake', '@Dave_hk', 2, 50_000_000_000], ['wait', 14]],
  '602-603': [['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 20_000_000_000], ['wait', 7]],
}
/** A long amount may break at its decimal point, never in the middle of the digits. */
const Money = ({ text }: { text: string }) => { const i = text.indexOf('.'); return i < 0 ? text : <>{text.slice(0, i + 1)}<wbr />{text.slice(i + 1)}</> }
const START: Place = { pair: 'hidden', which: 0, list: HIDDEN[0]!.list }, linked = (): Place | null => fromLink(location.hash, HIDDEN.length)

export function App() {
  const [first] = useState(() => linked() ?? START), [pair, setPair] = useState<PairId>(first.pair), [which, setWhich] = useState(first.which), [list, setList] = useState<List>(first.list), [load, setLoad] = useState(0), [turn, setTurn] = useState(0)
  const { status, play, clear } = useEngine(first.pair), it = PAIRS.find((p) => p.id === pair)!, bug = pair === 'hidden' ? HIDDEN[which]!.bug : null
  const told = status.kind === 'done' ? explain(status.result, it, status.result.refused.map((x) => refusal(list[x.step]!, x))) : null, busy = status.kind === 'busy', found = pair === 'hidden' && told !== null && told.sentence !== 'The books balance. This list misses the mistake.'
  const answer = useRef<HTMLDivElement>(null)
  // On a phone the answer is below the list; bring it into view once the page has tipped.
  useEffect(() => { const el = answer.current; if (status.kind !== 'done' || !el || el.getBoundingClientRect().bottom <= innerHeight) return; el.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [status])
  const open = (l: List) => { setList(l); setLoad((n) => n + 1); clear() }
  const start = (p: Place) => { setTurn((n) => n + 1); play(p.pair, p.pair === 'hidden' ? HIDDEN[p.which]!.bug : null, p.list) }
  const go = () => { const p = { pair, which, list }, to = toLink(p); if (to !== location.hash) history.pushState(null, '', to); start(p) }
  // A link, or the Back button, brings a result back by playing it again.
  useEffect(() => {
    const show = () => { const p = linked(); setPair((p ?? START).pair); setWhich((p ?? START).which); open((p ?? START).list); if (p) start(p) }
    if (linked()) start(first)
    addEventListener('popstate', show); return () => removeEventListener('popstate', show)
  }, [play, clear])
  useEffect(() => { document.title = told ? `${told.sentence} Breakeven` : 'Breakeven: does the money still add up?' }, [told?.sentence])
  const books = told?.lines.length ? told.lines : ['TAO in wallets', 'TAO in the pools', 'Subnet 2 coins', 'Subnet 3 coins'].map((label) => ({ label, old: '', new: '', out: [false, false] as const }))
  return <>
    <header className="top"><a className="brand" href="/"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 13.5 29 10v3.6L3 17z" /><path d="M16 15.5 23 28H9z" /></svg>Breakeven</a><nav aria-label="On this page"><a href="#signing">For keyholders</a><a href="#round">For miners</a><a href="#rounds">Rounds</a><a href="https://github.com/egbujor-emmanuel/breakeven#readme">Code</a></nav></header>
    <main>
    <section className="hero" aria-labelledby="title">
      <div className="say">
        <h1 id="title">Does the money still add up?</h1>
        <p className="lede">Every Bittensor release changes the code that holds people’s money. Play the same actions on two versions of the real code, and see who ends up with what.</p>
        <div className="controls">
          <label><span>Compare</span><select value={pair} disabled={busy} onChange={(e) => { const p = e.target.value as PairId; setPair(p); open(p === 'hidden' ? HIDDEN[which]!.list : SHOWS[p]) }}>{PAIRS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          <button type="button" className="play" disabled={busy} onClick={go}>{busy ? 'Playing' : 'Play the list'}</button>
          {pair === 'hidden' && <button type="button" className="plain" disabled={busy} onClick={() => { const n = (which + 1) % HIDDEN.length; setWhich(n); open(HIDDEN[n]!.list) }}>Hide a different mistake</button>}
        </div>
      </div>
      <Beam tilt={told?.tilt ?? 0} turn={turn}>
        <div className="sheet">
          <Alert key={turn}>{told && <p className={`result ${told.mood}`}>{told.sentence}</p>}</Alert>
          <p className="band" aria-hidden="true">The list, played on both</p>
          <div className="side"><Editor key={load} list={list} disabled={busy} onChange={(l) => { setList(l); if (status.kind !== 'idle') clear() }} /></div>
          <div className="books"><table>
            <caption className="visually-hidden">The books on both versions</caption>
            <thead><tr><th scope="col">The books</th><th scope="col">{it.oldName}</th><th scope="col">{it.newName}</th></tr></thead>
            <tbody>{books.map((l) => <tr key={l.label} className={l.out[0] || l.out[1] ? 'bad' : undefined}><th scope="row">{l.label}</th><td className={l.out[0] ? 'out' : undefined}><Money text={l.old} /></td><td className={l.out[1] ? 'out' : undefined}><Money text={l.new} /></td></tr>)}</tbody>
          </table>{told && told.more > 0 && <p className="more">{told.more} more balance{told.more === 1 ? '' : 's'} changed</p>}</div>
        </div>
      </Beam>
      <div className="answer" role="status" ref={answer}>
        {status.kind === 'idle' && <p className="next">{pair === 'hidden' ? 'One wrong step is hidden in our copy. Press play, or change the list first.' : 'Both are the code Bittensor really released. Press play, or change the list first.'}</p>}
        {status.kind === 'busy' && <p className="next">{status.text}</p>}
        {status.kind === 'failed' && <p className="next">{status.text}</p>}
        {told && <><p className="next">{told.next}{found && bug && ` ${changed(bug.kind, partOf(bug.name))}`}</p><p><CopyButton key={turn} text={location.href} idle="Copy a link to this result" /></p></>}
      </div>
    </section>
    <Below />
    </main>
  </>
}
