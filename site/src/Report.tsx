import { useEffect, useId, useState, type ReactNode } from 'react'
import { CopyButton } from './CopyButton.tsx'
import { byAction, readReport, split, type Found, type Moved, type Read } from './readReport.ts'
const REPORTS = [['v600-v601', 'Release 600 to 601'], ['v507-v508', 'Release 507 to 508'], ['v601-v602', 'Release 601 to 602'], ['v602-v603', 'Release 602 to 603']] as const
const VIEWS = [['pair', 'Side by side'], ['words', 'Word for word']] as const
type View = (typeof VIEWS)[number][0]

/** The amount, with the digits that differ from the other release marked. */
const Amount = ({ same, own }: { same: string; own: string }) => <>{same}{own && <mark>{own}</mark>}</>

const By = ({ found }: { found: Found | null }) => (found ? <p className="by">Found by our miner {found.miner} in round {found.round}</p> : null)

const Change = ({ m }: { m: Moved }) => {
  const [same, before, after] = split(m.before, m.after)
  return <tr>
    <th scope="row"><b>{m.who} ends with {m.by} {m.more ? 'more' : 'less'}</b><span>{m.what}</span>{m.why && <p className="by">{m.why[0]!.toUpperCase() + m.why.slice(1)}</p>}<By found={m.found} /><details><summary>Shortest way to see it</summary><ol>{m.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></details></th>
    <td><Amount same={same} own={before} /></td><td><Amount same={same} own={after} /></td>
  </tr>
}
const Two = ({ about, first, from, to, children }: { about: string; first: string; from: string; to: string; children: ReactNode }) => <table className="moved"><caption className="visually-hidden">{about}</caption>
  <thead><tr><th scope="col">{first}</th><th scope="col">Release {from}</th><th scope="col">Release {to}</th></tr></thead><tbody>{children}</tbody></table>

function Pair({ r, from, to }: { r: Read; from: string; to: string }) {
  return <>
    <div className="notes"><div><h4>Do the books balance?</h4>{r.books.map((b) => <p key={b}>{b}</p>)}</div>
      {r.quiet.length > 0 && <div><h4>Whose money changes?</h4>{r.quiet.map((q) => <p key={q}>{q}</p>)}</div>}</div>
    {r.moved.length > 0 && <Two about="Changed amounts on both releases" first="Whose money changes" from={from} to={to}>{r.moved.map((m) => <Change key={m.who + m.what} m={m} />)}</Two>}
    {r.answers.length > 0 && <Two about="Actions answered differently by the two releases" first="Actions that get a different answer" from={from} to={to}>{byAction(r.answers).map((a) => <tr key={a.what}><th scope="row"><b>{a.what}</b><By found={a.found} /></th><td>{a.before}</td><td>{a.after}</td></tr>)}</Two>}
    <details className="rest"><summary>How it was checked</summary>{[...r.summary, ...r.rest].map((l) => <p key={l}>{l}</p>)}</details>
  </>
}

export function Report() {
  const [which, setWhich] = useState<string>(REPORTS[0][0]), [text, setText] = useState<string | null>(null), [failed, setFailed] = useState(false), [view, setView] = useState<View>('pair'), name = useId()
  useEffect(() => {
    const stop = new AbortController(); setText(null); setFailed(false)
    fetch(`/reports/${which}.txt`, { signal: stop.signal }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))).then(setText).catch((e: Error) => { if (e.name !== 'AbortError') setFailed(true) })
    return () => stop.abort()
  }, [which])
  const r = text === null ? null : readReport(text), [from = '', to = ''] = which.replaceAll('v', '').split('-')
  return <div className="report">
    <div className="bar">
      <label><span className="visually-hidden">Which release</span><select value={which} onChange={(e) => setWhich(e.target.value)}>{REPORTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <fieldset className="views"><legend className="visually-hidden">How to show the report</legend>{VIEWS.map(([v, t]) => <label key={v}><input type="radio" name={name} checked={view === v} onChange={() => setView(v)} /><span>{t}</span></label>)}</fieldset>
      {text !== null && <CopyButton key={which} text={text} idle="Copy the report" />}
    </div>
    <div className="paper">
      <div role="status">{failed ? <p>This report could not be loaded. Reload the page to try again.</p> : r ? <h3>{r.verdict}</h3> : <p>Loading the report</p>}</div>
      {r && text !== null && (view === 'pair' ? <Pair key={which} r={r} from={from} to={to} /> : <div className="words" tabIndex={0} role="region" aria-label="The full report">{text.trim()}</div>)}
    </div>
  </div>
}
