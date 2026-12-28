import { useEffect, useRef, useState } from 'react'
const SHOWN = 2000
/** Copies text and says so, on the button and to a screen reader. */
export function CopyButton({ text, idle }: { text: string; idle: string }) {
  const [said, setSaid] = useState<string | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const tell = (s: string) => { setSaid(s); clearTimeout(timer.current); timer.current = setTimeout(() => setSaid(null), SHOWN) }
  const copy = () => { navigator.clipboard.writeText(text).then(() => tell('Copied'), () => tell('This browser blocked copying')) }
  return <button type="button" className="copy" onClick={copy}><span aria-live="polite">{said ?? idle}</span></button>
}
