import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/familjen-grotesk'
import '@fontsource-variable/atkinson-hyperlegible-next'
import 'lenis/dist/lenis.css'
import './style.css'
import Lenis from 'lenis'
import gsap from 'gsap'
import { App } from './App.tsx'
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { const lenis = new Lenis({ autoRaf: false }); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0) }
