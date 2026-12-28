/** Reads the saved one-page report, so the page can set the two releases side by side. The report stays the source. */
export interface Moved { who: string; what: string; by: string; more: boolean; before: string; after: string; steps: string[] }
export interface Read { verdict: string; summary: string[]; books: string[]; quiet: string[]; moved: Moved[]; rest: string[] }

const MOVED = /^\s{2}(.+?) ends with (.+?) (less|more): (.+), (\S+) -> (\S+)\. Shortest way to see it:$/
const STEP = /^\s{4}\d+\. (.+)$/, ABOUT_BOOKS = 'Do the books balance on the new release?', ABOUT_MONEY = 'Whose money changes?'

/** Every line of the report ends up somewhere: a line this does not know goes to `rest`, never away. */
export function readReport(text: string): Read {
  const [, verdict = '', ...lines] = text.split('\n'), empty: Read = { verdict, summary: [], books: [], quiet: [], moved: [], rest: [] }
  return lines.reduce<{ r: Read; part: 'summary' | 'books' | 'quiet' | 'rest' }>(({ r, part }, line) => {
    if (!line.trim()) return { r, part: part === 'summary' ? part : 'rest' }
    if (line === ABOUT_BOOKS) return { r, part: 'books' }
    if (line === ABOUT_MONEY) return { r, part: 'quiet' }
    const m = part === 'quiet' ? MOVED.exec(line) : null
    if (m) return { r: { ...r, moved: [...r.moved, { who: m[1]!, by: m[2]!, more: m[3] === 'more', what: m[4]!, before: m[5]!, after: m[6]!, steps: [] }] }, part }
    const s = part === 'quiet' ? STEP.exec(line) : null, last = r.moved.at(-1)
    if (s && last) return { r: { ...r, moved: [...r.moved.slice(0, -1), { ...last, steps: [...last.steps, s[1]!] }] }, part }
    return { r: { ...r, [part]: [...r[part], line.trim()] }, part }
  }, { r: empty, part: 'summary' }).r
}

/** Where two amounts stop agreeing: the shared start, then each one's own ending. */
export function split(a: string, b: string): [string, string, string] {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return [a.slice(0, i), a.slice(i), b.slice(i)]
}
