import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/spline-sans'
import 'lenis/dist/lenis.css'
import './style.css'
import { App } from './App.tsx'
import { startScroll } from './scroll.ts'
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
startScroll()
