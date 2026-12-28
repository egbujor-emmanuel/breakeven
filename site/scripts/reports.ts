/** The saved reports, word for word, for the page. */
import fs from 'node:fs'
const at = (p: string) => new URL(p, import.meta.url)
for (const f of fs.readdirSync(at('../../evidence/releases/'))) if (/^v\d+-v\d+\.txt$/.test(f)) fs.copyFileSync(at(`../../evidence/releases/${f}`), at(`../public/reports/${f}`))
