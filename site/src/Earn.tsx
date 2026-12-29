/** How a miner earns: five steps beside one real round, which changes with the step. It walks through once, and stops for good when somebody chooses a step. */
import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { Board } from './Board.tsx'
import { FATES, SWAP, type Fate, type Mistake } from './mistakes.ts'
import data from './one-round.json'
gsap.registerPlugin(ScrollTrigger)
interface Entry { miner: number; lists: number; words: string[]; locked: string }
const R = data as unknown as { round: number; number: number; quota: number; entries: Entry[]; mistakes: Mistake[] }, PAID = R.mistakes.filter((m) => m.fate === 'paid'), SECONDS = 4.5
const STEPS = [
  ['Miners lock their lists', 'A list is a few plain money actions, never a program. It goes onto the Bittensor chain locked to a random number that does not exist yet, so nobody can read it or copy it.'],
  ['The number arrives and everything opens', 'Every 90 minutes a public random number unlocks all entries at once. The chain opens them itself.'],
  ['The same number hides the mistakes', 'It picks up to 40 single instructions, each broken in its own copy of the real code. Nobody knew them while entries were open, and that includes us.'],
  ['Validators play every list', 'A mistake is caught when the books stop adding up, somebody ends up with different money, or the chain stops.'],
  ['The first list to catch it is paid', 'The first 8 mistakes that somebody catches pay one eighth each. A list that is already in the public collection earns nothing, and a share nobody earned is burned.'],
] as const
const key = (fates: readonly Fate[]) => <ul className="legend">{FATES.filter(([f]) => fates.includes(f)).map(([f, t]) => <li key={f}><span className="board"><i className={f} /></span>{t}</li>)}</ul>
function Picture({ step }: { step: number }) {
  if (step < 2) return <><p className="cap">{step === 0 ? `Four real entries of round ${R.round}, as they stood on the chain` : `Random number ${R.number.toLocaleString('en-GB')} arrives, and the same four entries open`}</p>
    <div className="entries">{R.entries.map((e) => <div className="entry" key={e.miner}><b>Miner {e.miner}</b>{step === 0 ? <p className="locked">{e.locked.slice(0, 116)}</p> : <ol>{e.words.map((w) => <li key={w}>{w}</li>)}</ol>}</div>)}</div></>
  if (step < 4) return <><p className="cap">{step === 2 ? `The ${R.mistakes.length} mistakes of round ${R.round}, each in its own copy of the code` : 'The same mistakes, once every list has been played'}</p>
    <Board mistakes={R.mistakes} shown={() => step === 3} />{step === 3 ? key(['paid', 'known', 'missed']) : <p className="cap">In the order they stand in the code</p>}</>
  return <><p className="cap">Round {R.round} paid {PAID.length} of its {R.quota} shares. The other {R.quota - PAID.length} were burned</p>
    <div className="entries">{PAID.map((m) => <div className="entry won" key={m.part}><b>Miner {m.miner}</b><p>We had turned {SWAP[m.kind]}, in the part of the code called “{m.part}”. This miner’s list showed it first.</p></div>)}</div>
    <div className="shares">{Array.from({ length: R.quota }, (_, i) => <i key={i} className={i < PAID.length ? 'paid' : 'missed'} />)}</div></>
}
export function Earn() {
  const [step, setStep] = useState(0), [going, setGoing] = useState(false), root = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  useGSAP(() => { if (!still() && innerWidth > 1040) ScrollTrigger.create({ trigger: root.current, start: 'top 55%', once: true, onEnter: () => setGoing(true) }) }, { scope: root })
  useEffect(() => { if (!going) return; if (step === STEPS.length - 1) return setGoing(false); const t = gsap.delayedCall(SECONDS, () => setStep(step + 1)); return () => { t.kill() } }, [going, step])
  useGSAP(() => { if (still()) return; gsap.from(stage.current!.querySelectorAll('.entry, .board i, .shares i'), { autoAlpha: 0, y: 8, duration: 0.3, stagger: { amount: 0.4 }, ease: 'power2.out' }) }, { dependencies: [step], scope: stage })
  return <section aria-labelledby="round" ref={root}><h2 id="round">How a miner earns</h2>
    <p className="lede">Between releases, miners compete to build the collection. Their lists are tested against mistakes hidden in copies of the real code.</p>
    <div className="earn">
      <div className="walk"><ol>{STEPS.map(([t, d], i) => <li key={t} className={i === step ? 'now' : undefined}>
        <h3><button type="button" aria-expanded={i === step} onClick={() => { setGoing(false); setStep(i) }}><span className="disc" aria-hidden="true">{i + 1}</span>{t}</button></h3>{i === step && <p>{d}</p>}</li>)}</ol>
        {going && <button type="button" className="plain" onClick={() => setGoing(false)}>Stop here</button>}</div>
      <div className="stage" ref={stage} aria-live={going ? 'off' : 'polite'}><Picture key={step} step={step} /></div>
    </div></section>
}
