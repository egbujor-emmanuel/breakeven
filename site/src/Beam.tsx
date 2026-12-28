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
    const roll = el.offsetWidth * 1.1
    gsap.utils.toArray<SVGElement>(el.querySelectorAll('.coin')).forEach((c, i) => {
      if (!tilt) return void t.to(c, { x: 0, rotation: 0, duration: 0.6, ease: 'power2.out' }, 0)
      const x = Math.sign(tilt) * roll; t.to(c, { x, rotation: (x / (2 * Math.PI * R)) * 360, duration: 1.9, ease: 'power2.in' }, 0.25 + 0.07 * i)
    })
  }, { dependencies: [tilt, turn], scope: root })
  return <div className="scale" ref={root}>
    <div className="load">{children}
      <div className="plank" aria-hidden="true">{COINS.map((x) => <svg key={x} className="coin" style={{ left: `${x}%` }} viewBox="0 0 26 26" width={R * 2} height={R * 2}><circle cx="13" cy="13" r="12" /><path d="M8 9.5h10M13 9.5v8" /></svg>)}</div>
    </div>
    <svg className="fulcrum" viewBox="0 0 60 40" aria-hidden="true"><path d="M30 0 58 40H2z" /></svg>
  </div>
}
