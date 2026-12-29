/** How a miner earns: one real round, pulled apart into five sheets. Adapted from the template's layers drawing (see THIRD_PARTY.md). */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { clamp, ease } from './solid.ts'
import { SWAP, type Mistake } from './mistakes.ts'
import { edgeOf, fillOf, Hatch } from './Tones.tsx'
import data from './one-round.json'
interface Entry { miner: number; lists: number; words: string[]; locked: string }
const R = data as unknown as { round: number; number: number; quota: number; entries: Entry[]; mistakes: Mistake[] }, PAID = R.mistakes.filter((m) => m.fate === 'paid')
const WIDE = 300, DEEP = 200, RISE = 96, PART = 62, ISO = 'matrix(.866 -.5 .866 .5 0 150)', MID = 2
const STEPS: readonly (readonly [string, string, string])[] = [
  ['Miners lock their lists', 'Each miner sends one entry of up to 12 lists. A list is a few plain money actions, never a program. The entry goes onto the Bittensor chain locked to a random number that does not exist yet, so nobody can read it or copy it.', `The sheet shows the four entries of round ${R.round}, as they stood on the chain.`],
  ['The number arrives and everything opens', 'Every 90 minutes a public random number unlocks all entries at once. The chain opens them itself.', `Random number ${R.number.toLocaleString('en-GB')} opened this one. Miner ${R.entries[2]!.miner}’s entry began: ${R.entries[2]!.words[1]}.`],
  ['The same number hides the mistakes', 'It picks up to 40 single instructions, each broken in its own copy of the real code. Nobody knew them while entries were open, and that includes us.', `Each square is one of the ${R.mistakes.length} mistakes in round ${R.round}.`],
  ['Validators play every list', 'A mistake is caught when the books stop adding up, somebody ends up with different money, or the chain stops.', 'Solid squares were caught by a miner. Hatched ones were already caught by the public collection.'],
  ['The first list to catch it is paid', 'First means first on the chain. The first 8 mistakes that somebody catches pay one eighth of the round each. A list that is already in the public collection earns nothing, and a share nobody earned is burned.', `Round ${R.round} paid ${PAID.length} of its ${R.quota} shares. ${PAID.map((m) => `Miner ${m.miner} showed that we had turned ${SWAP[m.kind]}`).join('. ')}.`],
]
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const board = (shown: boolean) => R.mistakes.map((m, i) => { const f = shown ? m.fate : 'missed'; return <rect key={i} x={20 + (i % 10) * 26.4} y={20 + Math.floor(i / 10) * 35} width={21} height={28} fill={shown ? fillOf(f, 'earn-hatch') : 'none'} stroke={shown ? edgeOf(f) : 'currentColor'} strokeWidth={1.2} /> })
const ART: readonly ReactNode[] = [
  R.entries.map((e, i) => <g key={e.miner}><rect className="ln" x={18} y={16 + i * 44} width={264} height={36} /><rect className="fl" x={18} y={16 + i * 44} width={62} height={36} opacity={0.12} /><text x={26} y={39 + i * 44}>Miner {e.miner}</text><text className="small" x={90} y={31 + i * 44}>{e.locked.slice(0, 29)}</text><text className="small" x={90} y={45 + i * 44}>{e.locked.slice(29, 58)}</text></g>),
  R.entries.map((e, i) => <g key={e.miner}><text x={18} y={26 + i * 46}>Miner {e.miner}</text>{e.words.slice(0, 2).map((w, k) => <text key={w} className="small" x={80} y={23 + i * 46 + k * 14}>{cut(w, 42)}</text>)}<path className="ln" d={`M18 ${46 + i * 46}H282`} opacity={0.4} /></g>),
  <g key="hidden"><text x={20} y={180}>{R.number.toLocaleString('en-GB')}</text>{board(false)}</g>,
  <g key="played"><text x={20} y={180}>{`${PAID.length} caught by miners`}</text>{board(true)}</g>,
  Array.from({ length: R.quota }, (_, i) => { const x = 20 + (i % 4) * 66, y = 20 + Math.floor(i / 4) * 82, m = PAID[i]; return <g key={i}><rect className={m ? 'fl' : 'ln'} x={x} y={y} width={58} height={74} />{m ? <text x={x + 8} y={y + 42} className="on">Miner {m.miner}</text> : <path className="ln" d={`M${x} ${y + 74}L${x + 58} ${y}`} opacity={0.45} />}</g> }),
]
export function Earn() {
  const [on, setOn] = useState(3), draw = useRef<SVGSVGElement>(null), active = useRef(on), wake = useRef<() => void>(() => undefined); active.current = on
  useEffect(() => {
    const svg = draw.current!, still = matchMedia('(prefers-reduced-motion: reduce)').matches, sheets = [...svg.querySelectorAll<SVGGElement>('.leaf')], ties = [...svg.querySelectorAll<SVGLineElement>('.tie')], push = sheets.map(() => 0)
    let open = still ? 1 : 0, raf = 0, last = 0
    const put = () => {
      sheets.forEach((s, i) => s.setAttribute('transform', `translate(${(push[i]! * 34).toFixed(2)} ${((MID - i) * RISE * open - push[i]! * 20 - push.slice(0, i).reduce((n, v) => n + v, 0) * PART + push.slice(i + 1).reduce((n, v) => n + v, 0) * PART).toFixed(2)})`))
      ties.forEach((t) => { t.setAttribute('y1', String(Number(t.dataset['y']) + (MID * RISE + PART) * open)); t.setAttribute('y2', String(Number(t.dataset['y']) - (MID * RISE + PART) * open)) })
    }
    const tick = (now: number) => {
      raf = 0; const dt = clamp((now - last) / 1000, 0, 0.05); last = now; let moving = false; const r = svg.getBoundingClientRect(), to = still ? 1 : ease(clamp((innerHeight * 0.95 - (r.top + r.height / 2)) / (innerHeight * 0.42)))
      const go = (v: number, k: number, tau: number) => { if (Math.abs(k - v) < 0.001 || still) return k; moving = true; return v + (k - v) * (1 - Math.exp(-dt / tau)) }
      open = go(open, to, 0.18); push.forEach((v, i) => { push[i] = go(v, i === active.current ? open : 0, 0.16) }); put(); if (moving) wake.current()
    }
    wake.current = () => { if (!raf) raf = requestAnimationFrame(tick) }
    const scrolled = () => wake.current(); addEventListener('scroll', scrolled, { passive: true }); put(); scrolled()
    return () => { cancelAnimationFrame(raf); raf = 0; removeEventListener('scroll', scrolled) }
  }, [])
  useEffect(() => wake.current(), [on])
  return <section className="layers" aria-labelledby="round">
    <div><h2 id="round" tabIndex={-1}>How a miner earns</h2>
      <p>Between releases, miners compete to build the collection. This is one real round, in five sheets.</p>
      <ol className="steps">{STEPS.map(([t, d, real], i) => <li key={t}><button type="button" aria-expanded={on === i} aria-controls={`step-${i}`} onClick={() => setOn(i)}>{t}</button><div className="fold" id={`step-${i}`} inert={on !== i}><div><p>{d}</p><p className="real">{real}</p></div></div></li>)}</ol></div>
    <svg ref={draw} className="apart" viewBox="-14 -262 500 824" role="img" aria-label={`Round ${R.round} as five stacked sheets: the locked entries, the opened entries, the hidden mistakes, the mistakes that were caught, and the eight shares`}>
      <Hatch id="earn-hatch" />
      {([[0, 150], [259.8, 0], [433, 100]] as const).map(([x, y]) => <line key={x} className="tie" x1={x} x2={x} data-y={y} />)}
      {ART.map((art, i) => <g key={i} className="leaf" data-on={on === i ? '' : undefined} onClick={() => setOn(i)}><g transform={ISO}><rect className="pane" width={WIDE} height={DEEP} />{art}</g></g>)}
    </svg>
  </section>
}
