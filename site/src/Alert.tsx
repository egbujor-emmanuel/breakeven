/** The verdict: a slip that comes up at the corner of the sheet once the list has been played. */
import { useRef, type ReactNode } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
export function Alert({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null), shown = Boolean(children)
  useGSAP(() => { if (shown && !matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.from(root.current, { scale: 0.86, y: 16, autoAlpha: 0, duration: 0.45, delay: 0.12, ease: 'back.out(1.7)', transformOrigin: '100% 100%' }) }, { dependencies: [shown], scope: root })
  return <div className="alert" role="status" ref={root}>{children}</div>
}
