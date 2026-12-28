/** Reads the saved one-page report, so the page can set the two releases side by side. The report stays the source. */
export interface Moved { who: string; what: string; by: string; more: boolean; before: string; after: string; found: Found | null; steps: string[]; why: string | null }
/** The miner whose list showed it, and the round it came from. */
export interface Found { miner: string; round: number }
export interface Answer { what: string; before: string; after: string; found: Found | null }
export interface Read { verdict: string; summary: string[]; books: string[]; quiet: string[]; moved: Moved[]; answers: Answer[]; rest: string[] }

const MOVED = /^\s{2}(.+?) ends with (.+?) (less|more): (.+), (\S+) -> (\S+)\.(?: Found by miner (\w+), round (\d+)\.)? Shortest way to see it:$/
const ANSWER = /^\s{2}(.+): was "(.+)", now "(.+?)"(?: \(found by miner (\w+), round (\d+)\))?$/, ABOUT_ANSWERS = 'Actions that now get a different answer:'
const STEP = /^\s{4}\d+\. (.+)$/, WHY = /^\s{4}Why: (.+)$/, ABOUT_BOOKS = 'Do the books balance on the new release?', ABOUT_MONEY = 'Whose money changes?'

const foundBy = (miner?: string, round?: string): Found | null => (miner && round ? { miner, round: Number(round) } : null)

/** Every line of the report ends up somewhere: a line this does not know goes to `rest`, never away. */
export function readReport(text: string): Read {
  const [, verdict = '', ...lines] = text.split('\n'), empty: Read = { verdict, summary: [], books: [], quiet: [], moved: [], answers: [], rest: [] }
  return lines.reduce<{ r: Read; part: 'summary' | 'books' | 'quiet' | 'answers' | 'rest' }>(({ r, part }, line) => {
    if (!line.trim()) return { r, part: part === 'summary' ? part : 'rest' }
    if (line === ABOUT_BOOKS) return { r, part: 'books' }
    if (line === ABOUT_MONEY) return { r, part: 'quiet' }
    if (line === ABOUT_ANSWERS) return { r, part: 'answers' }
    const a = part === 'answers' ? ANSWER.exec(line) : null
    if (a) return { r: { ...r, answers: [...r.answers, { what: a[1]!, before: a[2]!, after: a[3]!, found: foundBy(a[4], a[5]) }] }, part }
    if (part === 'answers') return { r: { ...r, rest: [...r.rest, line.trim()] }, part: 'rest' }
    const m = part === 'quiet' ? MOVED.exec(line) : null
    if (m) return { r: { ...r, moved: [...r.moved, { who: m[1]!, by: m[2]!, more: m[3] === 'more', what: m[4]!, before: m[5]!, after: m[6]!, found: foundBy(m[7], m[8]), steps: [], why: null }] }, part }
    const s = part === 'quiet' ? STEP.exec(line) : null, last = r.moved.at(-1)
    if (s && last) return { r: { ...r, moved: [...r.moved.slice(0, -1), { ...last, steps: [...last.steps, s[1]!] }] }, part }
    const w = part === 'quiet' ? WHY.exec(line) : null
    if (w && last) return { r: { ...r, moved: [...r.moved.slice(0, -1), { ...last, why: w[1]! }] }, part }
    return { r: { ...r, [part]: [...r[part], line.trim()] }, part }
  }, { r: empty, part: 'summary' }).r
}

/** Where two amounts stop agreeing: the shared start, then each one's own ending. */
export function split(a: string, b: string): [string, string, string] {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return [a.slice(0, i), a.slice(i), b.slice(i)]
}

/** "lending.CoverageNotMet" is "refused: coverage not met", "ok" is "allowed". */
export const answered = (name: string): string => (name === 'ok' ? 'allowed' : `refused: ${(name.split('.').at(-1) ?? name).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()}`)
/** One row for each action. Two lists can meet different refusals of the same action; both are shown. */
export const byAction = (answers: readonly Answer[]): { what: string; before: string; after: string; found: Found | null }[] =>
  [...new Set(answers.map((a) => a.what))].map((what) => {
    const same = answers.filter((a) => a.what === what), all = (pick: (a: Answer) => string) => [...new Set(same.map((a) => answered(pick(a))))].map((s, i) => (i ? s.replace(/^refused: /, '') : s)).join(', or ')
    return { what, before: all((a) => a.before), after: all((a) => a.after), found: same.find((a) => a.found)?.found ?? null }
  })
