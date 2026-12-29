import { useId, useState } from 'react'
import { LIMITS, type Arg, type List, type Step } from '../../engine/src/list.ts'
import { coins, sayStep } from '../../engine/src/words.ts'
import { FORMS, formOf, newPerson, newStep, PEOPLE, toUnits, type Field } from './forms.ts'

interface Props { list: List; onChange: (l: List) => void; disabled: boolean }
const withArg = (s: Step, i: number, v: Arg): Step => s.map((x, j) => (j === i ? v : x)) as unknown as Step

function Amount({ value, onChange, name }: { value: string; onChange: (n: number | string) => void; name: string }) {
  const [text, setText] = useState(value), [no, setNo] = useState(''), bad = toUnits(text) === null, why = useId()
  return <><input className="amount" inputMode="decimal" aria-label={name} aria-invalid={bad} aria-describedby={no ? why : undefined} value={text} style={{ width: `calc(${Math.max(3, text.length + 1)}ch + 18px)` }}
    onChange={(e) => { setNo(''); setText(e.target.value); const n = toUnits(e.target.value); if (n !== null) onChange(n) }} onBlur={() => { if (!bad) return; setNo(`${text.trim() ? `“${text.trim().slice(0, 24)}” is not an amount this page can play` : 'An amount is needed'}, so this is ${value} again. Use a number from 0 to 999,999,999, such as 12.5.`); setText(value) }} />
    {no && <small className="no" id={why} role="status">{no}</small>}</>
}
function Pick({ value, options, onChange, name }: { value: string; options: readonly (readonly [string, string])[]; onChange: (v: string) => void; name: string }) {
  return <select aria-label={name} value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
}
const people = PEOPLE.map((p) => [p, p] as const), nets = [['0', 'root'], ['2', 'subnet 2'], ['3', 'subnet 3']] as const
function FieldOf({ as, value, onChange, name }: { as: Field; value: Arg; onChange: (v: Arg) => void; name: string }) {
  if (as === 'amount') return <Amount name={`${name}, amount`} value={coins(BigInt(String(value)))} onChange={onChange} />
  if (as === 'net') return <Pick name={`${name}, subnet`} value={String(value)} options={nets} onChange={(v) => onChange(Number(v))} />
  const tail = as === 'hotkey' ? '_hk' : ''
  return <Pick name={`${name}, person`} value={String(value).replace(/^@/, '').replace(/_h\w$/, '')} options={people} onChange={(v) => onChange(`@${v}${tail}`)} />
}
function Row({ step, n, onChange, onPerson }: { step: Step; n: number; onChange: (s: Step) => void; onPerson: (to: string) => void }) {
  const name = `Step ${n}`
  if (step[0] === 'wait') return <>wait <input className="amount" type="number" min={1} max={LIMITS.wait} aria-label={`${name}, blocks to wait`} value={step[1]} onChange={(e) => { const v = Math.round(Number(e.target.value)); if (v >= 1 && v <= LIMITS.wait) onChange(['wait', v]) }} /> blocks</>
  const form = formOf(step); if (!form) return <>{sayStep(step)}</>
  return <><Pick name={`${name}, who`} value={step[0]} options={people} onChange={onPerson} />{form.parts.map((p, i) => (typeof p === 'string' ? <span key={i}>{p}</span> : <FieldOf key={i} as={p[1]} name={name} value={step[p[0] + 2] as Arg} onChange={(v) => onChange(withArg(step, p[0] + 2, v))} />))}</>
}

export function Editor({ list, onChange, disabled }: Props) {
  // Rows need names that survive a deletion above them, or an amount box would show its neighbour's text.
  const [keys, setKeys] = useState(() => list.map(() => crypto.randomUUID())), add = useId(), full = list.length >= LIMITS.steps
  return <fieldset className="editor" disabled={disabled}>
    <legend className="visually-hidden">The list of money actions</legend>
    <ol>{list.map((s, i) => <li key={keys[i]}>
      <span className="sentence"><Row step={s} n={i + 1} onChange={(x) => onChange(list.map((y, j) => (j === i ? x : y)))} onPerson={(to) => onChange(newPerson(list, i, to))} /></span>
      <button type="button" className="remove" aria-label={`Remove step ${i + 1}`} disabled={list.length === 1} onClick={() => { setKeys(keys.filter((_, j) => j !== i)); onChange(list.filter((_, j) => j !== i)) }}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg></button>
    </li>)}</ol>
    <label className="add" htmlFor={add}><span className="visually-hidden">Add an action</span>
      <select id={add} value="" disabled={full} onChange={(e) => { if (!e.target.value) return; setKeys([...keys, crypto.randomUUID()]); onChange([...list, newStep(e.target.value)]) }}>
        <option value="">Add an action</option>{Object.entries(FORMS).map(([a, f]) => <option key={a} value={a}>{f.label}</option>)}<option value="wait">wait some blocks</option>
      </select></label>
  </fieldset>
}
