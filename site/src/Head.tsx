/** The bar at the top. The drawn word folds into the empty slot on the left as the page is scrolled. */
import { useEffect, useState, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { goTo } from './scroll.ts'
const PARTS = [['signing', 'Keyholders'], ['round', 'Miners'], ['rounds', 'Rounds']] as const
const jump = (e: MouseEvent, id: string) => { e.preventDefault(); goTo(id) }
export function Head({ onPaper }: { onPaper: () => void }) {
  const [here, setHere] = useState(''), [blue, setBlue] = useState(false)
  useEffect(() => {
    const read = () => setHere([...PARTS].reverse().find(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < innerHeight * 0.45)?.[0] ?? '')
    addEventListener('scroll', read, { passive: true }); return () => removeEventListener('scroll', read)
  }, [])
  // The other print is pulled across the sheet along the drawing's own 30 degree line.
  const flip = () => {
    const swap = () => { flushSync(() => setBlue(!blue)); document.documentElement.dataset['paper'] = blue ? 'white' : 'blue'; onPaper() }
    if (!('startViewTransition' in document) || matchMedia('(prefers-reduced-motion: reduce)').matches) return swap()
    void document.startViewTransition(swap).ready.then(() => {
      const k = innerWidth * 0.577, b = innerHeight, poly = (y: number) => `polygon(0 ${y + k}px, ${innerWidth}px ${y}px, ${innerWidth}px ${b + k + 40}px, 0 ${b + k + 40}px)`
      document.documentElement.animate({ clipPath: [poly(b), poly(-k - 20)] }, { duration: 900, easing: 'cubic-bezier(.6,0,.2,1)', pseudoElement: '::view-transition-new(root)' })
    }).catch(() => undefined)
  }
  return <header className="head">
    <a className="home" href="/" aria-label="Breakeven, back to the top" onClick={(e) => jump(e, '')}><i className="slot" /><span className="name">Breakeven</span></a>
    <nav aria-label="On this page">{PARTS.map(([id, t]) => <a key={id} href={`#${id}`} aria-current={here === id ? 'location' : undefined} onClick={(e) => jump(e, id)}>{t}</a>)}
      <a className="wide" href="https://github.com/egbujor-emmanuel/breakeven#readme">Code</a>
      <button type="button" aria-label={blue ? 'Switch to white paper' : 'Switch to blue paper'} title={blue ? 'White paper' : 'Blue paper'} onClick={flip}><i className="swatch" /><span className="wide">{blue ? 'White paper' : 'Blue paper'}</span></button></nav>
  </header>
}
