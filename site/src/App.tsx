import { useCallback, useEffect, useRef, useState } from 'react'
import type { List } from '../../engine/src/list.ts'
import { sayStep } from '../../engine/src/words.ts'
import { Below } from './Below.tsx'
import { Books } from './Books.tsx'
import { CopyButton } from './CopyButton.tsx'
import { Editor } from './Editor.tsx'
import { explain, type Told } from './explain.ts'
import { Head } from './Head.tsx'
import { fromLink, toLink, type Place } from './link.ts'
import { changed, partOf } from './mistakes.ts'
import { PAIRS, type Bug, type PairId } from './protocol.ts'
import { refusal } from './refusals.ts'
import { goTo } from './scroll.ts'
import { runSolid, type Shape, type Solid } from './solid.ts'
import { useEngine } from './useEngine.ts'
import pool from './bugs.json'

interface Hidden { list: List; bug: Bug }
const HIDDEN = pool as unknown as readonly Hidden[]
/** Lists that show something on each pair of real releases. */
const SHOWS: Record<Exclude<PairId, 'hidden'>, List> = {
  '600-601': [['Dave', 'subtensorModule.lockStake', '@Dave_hk', 2, 9_000_000_000], ['wait', 7]],
  '507-508': [['Dave', 'subtensorModule.addStake', '@Dave_hk', 2, 50_000_000_000], ['wait', 14]],
  '602-603': [['Dave', 'subtensorModule.removeStake', '@Dave_hk', 2, 20_000_000_000], ['wait', 7]],
}
/** Milliseconds. The longest a shared result waits for the page to be drawn. */
const DRAWN = 3000
const START: Place = { pair: 'hidden', which: 0, list: HIDDEN[0]!.list }, linked = (): Place | null => fromLink(location.hash, HIDDEN.length)
const shapeOf = (told: Told | null): Shape => (told?.mood === 'stopped' ? { kind: 'stopped' } : told?.gaps.length ? { kind: 'raised', blocks: told.gaps } : { kind: 'level' })

export function App() {
  const [first] = useState(() => linked() ?? START), [pair, setPair] = useState<PairId>(first.pair), [which, setWhich] = useState(first.which), [list, setList] = useState<List>(first.list), [load, setLoad] = useState(0), [turn, setTurn] = useState(0), [ready, setReady] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null), drawn = useRef(false), solid = useRef<Solid | null>(null), { status, play, clear } = useEngine(first.pair), it = PAIRS.find((p) => p.id === pair)!, bug = pair === 'hidden' ? HIDDEN[which]!.bug : null
  const told = status.kind === 'done' ? explain(status.result, it, status.result.refused.map((x) => refusal(list[x.step]!, x)), list.filter((s) => s[0] !== 'wait').length) : null, busy = status.kind === 'busy', found = pair === 'hidden' && told !== null && told.sentence !== 'The books balance. This list misses the mistake.'
  useEffect(() => { const s = runSolid(canvas.current!, () => { drawn.current = true; setReady(true) }); solid.current = s; return () => s.stop() }, [])
  useEffect(() => { solid.current?.show(shapeOf(told)); solid.current?.working(busy) }, [status])
  const [edited, setEdited] = useState(false), example = (p: PairId) => (p === 'hidden' ? HIDDEN[which]!.list : SHOWS[p]), open = (l: List) => { setEdited(false); setList(l); setLoad((n) => n + 1); clear() }
  const start = (p: Place) => { setTurn((n) => n + 1); play(p.pair, p.pair === 'hidden' ? HIDDEN[p.which]!.bug : null, p.list) }
  const go = () => { const p = { pair, which, list }, to = toLink(p); if (to !== location.hash) history.pushState(null, '', to); start(p) }
  // A link, or the Back button, brings a result back by playing it again.
  useEffect(() => {
    const show = () => { const p = linked(); setPair((p ?? START).pair); setWhich((p ?? START).which); open((p ?? START).list); if (p) start(p) }
    // The page is drawn first: on a small computer the engine would hold it up.
    let early = 0; const begin = () => { clearInterval(early); start(first) }
    if (linked()) { const from = performance.now(); early = window.setInterval(() => { if (drawn.current || performance.now() - from > DRAWN) begin() }, 50) }
    addEventListener('popstate', show); return () => { clearInterval(early); removeEventListener('popstate', show) }
  }, [play, clear])
  useEffect(() => { document.title = told ? `${told.sentence} Breakeven` : 'Breakeven: does the money still add up?' }, [told?.sentence])
  const onPaper = useCallback(() => solid.current?.recolor(), [])
  const idle = pair === 'hidden' ? 'One wrong step is hidden in our copy of the code. Play the list as it is, or change it first.' : 'Both are the code Bittensor really released. Play the list as it is, or change it first.'
  const verdict = told?.sentence ?? (status.kind === 'busy' || status.kind === 'failed' ? status.text : null)
  const Play = <button type="button" className="play" disabled={busy} onClick={go}>{busy ? 'Playing' : told ? 'Play it again' : 'Play the list'}</button>
  return <>
    <Head onPaper={onPaper} />
    <main data-ready={ready ? '' : undefined}>
      <section className="hero" aria-labelledby="title"><div className="stage">
        <h1 className="title" id="title"><span>Does the money</span><span>still add up?</span></h1>
        <div className="lede">
          {verdict ? <p className={`said${told ? ' result' : ''}`}>{verdict}</p> : <p>A Bittensor release can change what happens to people’s money. Play the same actions on two versions of the real code, and see who ends up with what.</p>}
          <div className="acts">{Play}<button type="button" className="under" onClick={() => goTo('sheet')}>{told ? 'See both sets of books' : 'See the list'}</button></div>
        </div>
        <p className="hint">{told?.gaps.length ? (told.gaps.length > 1 ? 'Each raised block is an amount that came out different. Point at one to read it.' : 'The raised block is the amount that came out different.') : `First step: ${sayStep(list[0]!)}`}</p>
      </div></section>

      <section className="work" aria-labelledby="sheet">
        <h2 id="sheet" tabIndex={-1}>One list, played on both</h2>
        <div className="controls">
          <label><span>Compare</span><select value={pair} disabled={busy} onChange={(e) => { const p = e.target.value as PairId; setPair(p); if (edited) clear(); else open(example(p)) }}>{PAIRS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          {pair === 'hidden' && <button type="button" className="under" disabled={busy} onClick={() => { const n = (which + 1) % HIDDEN.length; setWhich(n); open(HIDDEN[n]!.list) }}>Hide a different mistake</button>}
          {edited && <button type="button" className="under" disabled={busy} onClick={() => open(example(pair))}>Put our list back</button>}
        </div>
        <Books told={told} pair={it} turn={turn}><Editor key={load} list={list} disabled={busy} onChange={(l) => { setEdited(true); setList(l); if (status.kind !== 'idle') clear() }} /></Books>
        <div className="about" role="status">
          <p className={told ? `verdict result ${told.mood}` : 'verdict'}>{verdict ?? 'Not played yet'}</p>
          <div><p>{told ? <>{told.next}{found && bug && ` ${changed(bug.kind, partOf(bug.name))}`}</> : busy ? 'The real code is running in your browser.' : idle}</p>{told && <CopyButton key={turn} text={location.href} idle="Copy a link to this result" />}</div>
          {Play}
        </div>
      </section>
      <Below />
    </main>
    <canvas className="solid" ref={canvas} aria-hidden="true" />
  </>
}
