/** Joins the checked bugs with their lists for the page. Bugs come from the runs in bugs.ts, never by hand. */
import fs from 'node:fs'
const at = (p: string) => new URL(p, import.meta.url), lists = new Map((JSON.parse(fs.readFileSync(at('../../corpus/lists.json'), 'utf8')) as any[]).map((x) => [x.name, x.list])), seen = new Set<number>()
const rows = [0, 1].flatMap((n) => fs.readFileSync(at(`bugs-${n}.jsonl`), 'utf8').trim().split('\n').map((l) => JSON.parse(l))).sort((a, b) => (a.name === 'lending 2' ? -1 : b.name === 'lending 2' ? 1 : 0))
const out = rows.flatMap((r) => r.caught.flatMap((c: any) => (seen.has(c.id) ? [] : (seen.add(c.id), [{ list: lists.get(r.name), bug: c.site }]))))
fs.writeFileSync(at('../src/bugs.json'), JSON.stringify(out, null, 1) + '\n'); console.log(out.length, 'bugs')
