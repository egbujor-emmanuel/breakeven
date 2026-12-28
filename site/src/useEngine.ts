import { useCallback, useEffect, useRef, useState } from 'react'
import type { List } from '../../engine/src/list.ts'
import type { Ask, Bug, PairId, Result, Tell } from './protocol.ts'
export type Status = { kind: 'idle' } | { kind: 'busy'; text: string } | { kind: 'failed'; text: string } | { kind: 'done'; result: Result; pair: PairId }
export function useEngine(first: PairId) {
  const worker = useRef<Worker | null>(null), turn = useRef(0), waiting = useRef<PairId | null>(null), [status, setStatus] = useState<Status>({ kind: 'idle' })
  useEffect(() => {
    const w = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' }); worker.current = w
    w.onmessage = ({ data: m }: MessageEvent<Tell>) => {
      if (!waiting.current) return // getting ready quietly; the visitor has not asked for anything yet
      if (m.kind === 'stage') return setStatus({ kind: 'busy', text: m.text })
      if (m.kind === 'ready') return
      if (m.id !== null && m.id !== turn.current) return
      const pair = waiting.current; waiting.current = null
      setStatus(m.kind === 'result' ? { kind: 'done', result: m.result, pair } : { kind: 'failed', text: m.text })
    }
    w.onerror = () => { waiting.current = null; setStatus({ kind: 'failed', text: 'This browser could not start the engine. Try a current Chrome, Edge, Firefox or Safari.' }) }
    w.postMessage({ kind: 'ready', pair: first } satisfies Ask)
    return () => w.terminate()
  }, [first])
  const play = useCallback((pair: PairId, bug: Bug | null, list: List) => {
    waiting.current = pair; setStatus({ kind: 'busy', text: 'Getting ready' })
    worker.current?.postMessage({ kind: 'play', id: ++turn.current, pair, bug, list } satisfies Ask)
  }, [])
  const clear = useCallback(() => { waiting.current = null; turn.current++; setStatus({ kind: 'idle' }) }, [])
  return { status, play, clear }
}
