/** The scale. Whatever stands on it tips when the money does not add up. */
import { useRef, type ReactNode } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
gsap.registerPlugin(useGSAP)
const COINS = [3, 6.5, 93.5, 97] as const, R = 13
export function Beam({ tilt, turn, children }: { tilt: number; turn: number; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    const el = root.current; if (!el) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, narrow = innerWidth < 720
    if (still) { gsap.set(el.querySelector('.plank'), { rotation: tilt }); gsap.set(el.querySelectorAll('.coin'), { autoAlpha: tilt ? 0 : 1 }); return }
    const t = gsap.timeline({ defaults: { overwrite: 'auto' } })
    t.to(el.querySelector('.load'), { rotation: narrow ? tilt * 0.6 : tilt, duration: tilt ? 1.5 : 0.7, ease: tilt ? 'elastic.out(1, 0.42)' : 'power3.out' }, 0)
    const wide = el.querySelector<HTMLElement>('.plank')!.offsetWidth
    gsap.utils.toArray<SVGElement>(el.querySelectorAll('.coin')).forEach((c, i) => {
      if (!tilt) return void t.set(c, { y: 0, x: 0, rotation: 0 }, 0).to(c, { autoAlpha: 1, duration: 0.4 }, 0)
      // Each coin rolls to the low end of the beam, then falls off it.
      const place = (COINS[i]! / 100) * wide, x = tilt < 0 ? -place - R : wide - place + R, secs = 0.5 + 1.1 * Math.sqrt(Math.abs(x) / wide), start = 0.25 + 0.07 * i, turnBy = (x / (2 * Math.PI * R)) * 360
      t.to(c, { x, rotation: turnBy, duration: secs, ease: 'power2.in' }, start).to(c, { y: 190, x: x + Math.sign(x) * 70, rotation: turnBy * 1.2, duration: 0.5, ease: 'power1.in' }, start + secs).to(c, { autoAlpha: 0, duration: 0.18 }, start + secs + 0.32)
    })
  }, { dependencies: [tilt, turn], scope: root })
  return <div className="scale" ref={root}>
    <div className="load">{children}
      <div className="plank" aria-hidden="true">{COINS.map((x) => <svg key={x} className="coin" style={{ left: `${x}%` }} viewBox="0 0 26 26" width={R * 2} height={R * 2}><circle cx="13" cy="13" r="12" /><path d="M8 9.5h10M13 9.5v8" /></svg>)}</div>
    </div>
    <svg className="fulcrum" viewBox="0 0 60 40" aria-hidden="true"><path d="M30 0 58 40H2z" /></svg>
  </div>
}
