/** Makes deck/breakeven.pdf from index.html. Every figure on a slide is read from saved evidence here, never typed.
 * node deck/build.mjs [folder for a picture of each slide]   (BREAKEVEN_SITE names a site folder with its packages installed, if this one has none) */
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const site = fs.existsSync(path.join(root, 'site/node_modules')) ? path.join(root, 'site') : (process.env.BREAKEVEN_SITE ?? '')
const { chromium } = createRequire(path.join(site, 'package.json'))('playwright-core')

const text = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const embed = (file, type) => `data:${type};base64,${fs.readFileSync(file, 'base64')}`
const picture = (name) => embed(path.join(root, `docs/images/${name}.png`), 'image/png')
const found = (source, pattern) => {
  const m = pattern.exec(source)
  if (!m) throw new Error(`not in the evidence: ${pattern}`)
  return m[1]
}

const REPLACED = 'v500' // v501 replaced it before it was signed
const BLOCK_MINUTES = 12 / 60
const QUICK = 30

const waits = [...text('evidence/releases/signing-window.txt').matchAll(/^(v\d+) proposed .* blocks (\d+)/gm)]
  .filter((m) => m[1] !== REPLACED)
  .map((m) => Math.round(m[2] * BLOCK_MINUTES))
  .sort((a, b) => a - b)
const long = (m) => (m < 60 ? [m, 'min'] : m < 1440 ? [Math.round(m / 60), 'hours'] : [Math.round(m / 1440), 'days'])
const chips = waits.map((m) => `<div class="chip${m <= QUICK ? ' hot' : ''}"><b>${long(m)[0]}</b>${long(m)[1]}</div>`).join('')

const contest = text('evidence/contest-2/result.txt')
const caught = (who) => Number(found(contest, new RegExp(`^${who}\\s+caught (\\d+)`, 'm')))
const hidden = Number(found(contest, /(\d+) hidden bugs/))
const row = (name, who, hot) =>
  `<div class="row${hot ? ' us' : ''}"><span>${name}</span><b>${caught(who)}</b><div class="track">${Array.from({ length: hidden }, (_, i) => `<i${i < caught(who) ? ' class="on"' : ''}></i>`).join('')}</div></div>`

const report = text('evidence/releases/v507-v508.txt')
const rounds = JSON.parse(text('site/public/rounds.json')).rounds
const count = (fate) => rounds.reduce((n, r) => n + r.mistakes.filter((m) => m.fate === fate).length, 0)

const VALUES = {
  FONT: embed(path.join(site, 'node_modules/@fontsource-variable/spline-sans/files/spline-sans-latin-wght-normal.woff2'), 'font/woff2'),
  CHIPS: chips,
  MIDDLE: String(waits[(waits.length - 1) / 2]),
  WITHIN_HOUR: String(waits.filter((m) => m <= 60).length),
  RELEASES: String(waits.length),
  HIDDEN: String(hidden),
  CONTEST: row('Four specialists, each knowing one corner', 'crowd', true) + row('One tool given everything they know', 'informed') + row('One general tool', 'one') + row('The same tool, split into four copies', 'copies'),
  LISTS: found(report, /Played (\d+) lists/),
  SECONDS: found(report, /in (\d+) seconds/),
  ROUNDS_N: String(rounds.length),
  ROUNDS_HIDDEN: String(rounds.reduce((n, r) => n + r.mistakes.length, 0)),
  ROUNDS_PAID: String(count('paid')),
  WORD: picture('word'), REPORT: picture('report'), SHEETS: picture('sheets'), SQUARES: picture('rounds'), BOOKS: picture('books'),
}
const html = fs.readFileSync(path.join(here, 'index.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => {
  if (!(k in VALUES)) throw new Error(`no value for ${k}`)
  return VALUES[k]
})

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.setContent(html)
await page.evaluate(() => document.fonts.ready)
const over = await page.$$eval('section', (all) => all.flatMap((s, i) => (s.scrollHeight > 900 || s.scrollWidth > 1600 ? [i + 1] : [])))
if (over.length) console.log('too much on slide', over.join(', '))
await page.pdf({ path: path.join(here, 'breakeven.pdf'), width: '1600px', height: '900px', printBackground: true })
if (process.argv[2]) for (const [i, s] of (await page.$$('section')).entries()) await s.screenshot({ path: path.join(process.argv[2], `slide-${i + 1}.png`) })
await browser.close()
console.log(`breakeven.pdf, ${fs.statSync(path.join(here, 'breakeven.pdf')).size >> 10} KB, waits ${waits.join(' ')}, rounds ${VALUES.ROUNDS_PAID} of ${VALUES.ROUNDS_HIDDEN}`)
