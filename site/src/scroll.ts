/** One smooth scroller for the page. The address bar is left alone: it holds the visitor's result. */
import Lenis from 'lenis'
import gsap from 'gsap'
const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches
let lenis: Lenis | null = null
export function startScroll(): void {
  if (still() || lenis) return
  const l = new Lenis({ autoRaf: false }); lenis = l
  gsap.ticker.add((t) => l.raf(t * 1000)); gsap.ticker.lagSmoothing(0)
}
export function goTo(id: string): void {
  const el = id ? document.getElementById(id) : document.body; if (!el) return
  const y = id ? el.getBoundingClientRect().top + scrollY - (document.querySelector<HTMLElement>('.head')?.offsetHeight ?? 64) - 28 : 0
  if (id) el.focus({ preventScroll: true })
  if (lenis) lenis.scrollTo(y, { duration: 1.1 }); else scrollTo({ top: y })
}
