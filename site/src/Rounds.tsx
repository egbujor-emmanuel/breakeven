/** Every round so far. A measuring tool slides over them and adds up what it covers. Adapted from the template's year drawing (see THIRD_PARTY.md). */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { clamp, ease } from './solid.ts'
import { FATES, tell, type Fate, type Mistake } from './mistakes.ts'
import { Miners } from './Miners.tsx'
import { edgeOf, fillOf, Hatch } from './Tones.tsx'
interface Round { round: number; closed: number; miners: number; lists: number; voted: boolean; mistakes: Mistake[] }
type Hold = { jaw: 0 | 1 } | { at: number; lo: number; hi: number }
const COLS = 4, ROWS = 10, CELL = 24, GAP = 20, SPAN = COLS * CELL + GAP, TALL = ROWS * CELL, MOST = 14, NARROW = 620, FEW = 4
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }), hour = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const count = (rs: readonly Round[], f: Fate): number => rs.reduce((n, r) => n + r.mistakes.filter((m) => m.fate === f).length, 0)

/** Real rounds only. With none to show, the section stays off the page. */
export function Rounds() {
  const [d, setD] = useState<{ net: number; rounds: Round[] } | null>(null)
  useEffect(() => { fetch('/rounds.json').then((r) => (r.ok ? r.json() : null)).then(setD).catch(() => setD(null)) }, [])
  return d?.rounds.length ? <Measure net={d.net} all={[...d.rounds].sort((a, b) => a.round - b.round)} /> : null
}

function Measure({ net, all }: { net: number; all: readonly Round[] }) {
  const box = useRef<HTMLDivElement>(null), touched = useRef(false), hold = useRef<Hold | null>(null), [fits, setFits] = useState(MOST), [range, setRange] = useState<readonly [number, number]>([0, 0]), [at, setAt] = useState<number | null>(null)
  const rounds = all.slice(-fits), n = rounds.length, lo = clamp(range[0], 0, n - 1), hi = clamp(range[1], lo, n - 1), held = rounds.slice(lo, hi + 1), flat = rounds.flatMap((r, i) => r.mistakes.map((m, k) => ({ m, r, i, k }))), picked = at === null ? undefined : flat[at], paid = count(held, 'paid')
  useEffect(() => { const ro = new ResizeObserver(([e]) => setFits(e!.contentRect.width < NARROW ? FEW : MOST)); ro.observe(box.current!); return () => ro.disconnect() }, [])
  // The tool opens by itself once, so the reading is seen to change.
  useEffect(() => {
    if (touched.current) return
    const a = 0, b = n - 1; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setRange([a, b]); return }
    setRange([a, a]); let raf = 0, t0 = 0
    const tick = (now: number) => { t0 ||= now; const k = clamp((now - t0) / 1400); if (touched.current) return; setRange([a, a + Math.round((b - a) * ease(k))]); if (k < 1) raf = requestAnimationFrame(tick) }
    const io = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { io.disconnect(); raf = requestAnimationFrame(tick) } }, { threshold: 0.5 }); io.observe(box.current!)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [n])
  const set = (a: number, b: number) => { touched.current = true; const x = clamp(Math.round(a), 0, n - 1), y = clamp(Math.round(b), 0, n - 1); setRange([Math.min(x, y), Math.max(x, y)]) }
  const place = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * n, y: ((e.clientY - r.top) / r.height) * TALL } }
  const read = (e: PointerEvent) => { const { x, y } = place(e), i = Math.floor(x), col = Math.floor(((x - i) * SPAN - GAP / 2) / CELL), k = Math.floor(y / CELL) * COLS + col, j = col < 0 || col >= COLS ? -1 : flat.findIndex((f) => f.i === i && f.k === k); setAt(j < 0 ? null : j) }
  const drag = (e: PointerEvent) => {
    const h = hold.current; if (!h) return read(e)
    const { x } = place(e); if ('jaw' in h) return h.jaw ? set(lo, Math.max(lo, x - 1)) : set(Math.min(hi, x), hi)
    const by = clamp(Math.round(x - h.at), -h.lo, n - 1 - h.hi); if (by || touched.current) set(h.lo + by, h.hi + by)
  }
  const grab = (e: PointerEvent, h: Hold) => { hold.current = h; try { box.current!.setPointerCapture(e.pointerId) } catch { /* the pointer has already gone */ } }
  const STEP: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }
  const jaw = (k: 0 | 1) => <span className="jaw" role="slider" tabIndex={0} aria-label={k ? 'Last round measured' : 'First round measured'} aria-valuemin={1} aria-valuemax={n} aria-valuenow={(k ? hi : lo) + 1} aria-valuetext={`Round ${rounds[k ? hi : lo]!.round}`} style={{ left: `${((k ? hi + 1 : lo) / n) * 100}%` }}
    onPointerDown={(e) => { e.stopPropagation(); grab(e, { jaw: k }) }} onKeyDown={(e: KeyboardEvent) => { const by = STEP[e.key]; if (!by) return; e.preventDefault(); if (k) set(lo, Math.max(lo, hi + by)); else set(Math.min(hi, lo + by), hi) }} />
  const arrows = (e: KeyboardEvent) => { const by = STEP[e.key]; if (!by) return; e.preventDefault(); setAt(clamp((at ?? -1) + by, 0, flat.length - 1)) }
  return <section className="measure" aria-labelledby="rounds">
    <h2 id="rounds" tabIndex={-1}>{paid} mistake{paid === 1 ? '' : 's'} caught first by miners in {held.length} round{held.length === 1 ? '' : 's'}</h2>
    <p className="wide-text">Each square is one mistake we hid in a copy of the real code, on subnet {net} of Bittensor’s test network. The four miners and the validator are ours. GitHub’s computers work the rounds out again from what is on the chain, compare the result with our vote, and <a href="https://github.com/egbujor-emmanuel/breakeven/blob/record/rounds.jsonl">keep a public record</a>. <a href="https://github.com/egbujor-emmanuel/breakeven/blob/main/subnet/README.md#run-a-miner-or-a-validator">You can do the same</a>.</p>
    <div className="caliper">
      <div className="grid" ref={box} onPointerDown={(e) => { const { x } = place(e); read(e); if (!e.button && x >= lo && x <= hi + 1) grab(e, { at: x, lo, hi }) }} onPointerMove={drag} onPointerUp={() => { hold.current = null }} onPointerCancel={() => { hold.current = null }} onPointerLeave={() => { if (!hold.current) setAt(null) }}>
        <svg viewBox={`0 0 ${n * SPAN} ${TALL}`} aria-hidden="true"><Hatch id="round-hatch" />{flat.map(({ m, i, k }, j) => <rect key={j} x={i * SPAN + GAP / 2 + (k % COLS) * CELL + 2} y={Math.floor(k / COLS) * CELL + 2} width={CELL - 4} height={CELL - 4} fill={fillOf(m.fate, 'round-hatch')} stroke={j === at ? 'var(--hot)' : edgeOf(m.fate)} strokeWidth={j === at ? 3 : 1} />)}</svg>
        <i className="veil" style={{ left: 0, width: `${(lo / n) * 100}%` }} /><i className="veil" style={{ left: `${((hi + 1) / n) * 100}%`, right: 0 }} />
        <span className="reach" aria-hidden="true" style={{ left: `${(lo / n) * 100}%`, width: `${((hi + 1 - lo) / n) * 100}%` }}>{(hi - lo + 1) / n > 0.3 && <b>{held.reduce((s, r) => s + r.lists, 0)} lists played</b>}</span>
        {jaw(0)}{jaw(1)}
      </div>
      <ul className="times" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>{rounds.map((r) => <li key={r.round}>{hour.format(r.closed * 1000)}<span>{r.voted ? day.format(r.closed * 1000) : 'Vote not accepted'}</span></li>)}</ul>
    </div>
    <div className="key" role="group" tabIndex={0} aria-label="The arrow keys read out each mistake" onKeyDown={arrows}>{picked ? <p aria-live="polite">Round {picked.r.round}. {tell(picked.m)}</p> : <ul>{FATES.map(([f, t]) => <li key={f}><svg viewBox="0 0 16 16" aria-hidden="true"><rect x={0.5} y={0.5} width={15} height={15} fill={fillOf(f, 'round-hatch')} stroke={edgeOf(f)} /></svg>{t}</li>)}</ul>}</div>
    <div className="visually-hidden"><table><caption>Rounds, oldest first</caption><thead><tr><th scope="col">Round</th><th scope="col">Closed</th><th scope="col">Lists played</th><th scope="col">Caught by miners</th><th scope="col">Already caught by the collection</th><th scope="col">Caught by nobody</th></tr></thead>
      <tbody>{rounds.map((r) => <tr key={r.round}><th scope="row">{r.round}</th><td>{day.format(r.closed * 1000)} {hour.format(r.closed * 1000)}</td><td>{r.lists}</td><td>{r.voted ? count([r], 'paid') : 'Vote not accepted'}</td><td>{count([r], 'known')}</td><td>{count([r], 'missed')}</td></tr>)}</tbody></table></div>
    <Miners />
  </section>
}
