/** Makes deck/breakeven.pdf from index.html. Waits and rounds come from saved evidence, never typed. node deck/build.mjs */
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), site = fs.existsSync(path.join(root, 'site/node_modules')) ? path.join(root, 'site') : path.join(process.env.BREAKEVEN_SITE ?? '')
const { chromium } = createRequire(path.join(site, 'package.json'))('playwright-core'), font = (d) => { const dir = path.join(site, 'node_modules/@fontsource-variable', d, 'files'), f = fs.readdirSync(dir).find((n) => /-latin-wght-normal\.woff2$/.test(n)); return `data:font/woff2;base64,${fs.readFileSync(path.join(dir, f), 'base64')}` }
const waits = fs.readFileSync(path.join(root, 'evidence/releases/signing-window.txt'), 'utf8').matchAll(/^(v\d+) .* blocks (\d+)/gm), mins = [...waits].filter((m) => m[1] !== 'v500').map((m) => ({ v: m[1], min: (m[2] * 12) / 60 })).sort((a, b) => a.min - b.min), mid = mins[(mins.length - 1) / 2]
const x = (m) => 20 + (Math.log(m) - Math.log(3)) / (Math.log(7000) - Math.log(3)) * 1330, mark = (m, label) => `<path d="M${x(m)} 214V238" stroke="#14342b" stroke-width="2"/><text x="${x(m)}" y="272" text-anchor="middle" font-size="24" fill="#14342b">${label}</text>`
const chart = `<path d="M0 214H1380" stroke="#14342b" stroke-width="5"/>${mark(5, '5 minutes')}${mark(60, '1 hour')}${mark(480, '8 hours')}${mark(5474, '4 days')}` + mins.map((w) => `<circle cx="${x(w.min)}" cy="190" r="20" fill="#d9a520" stroke="#14342b" stroke-width="2.5"/>`).join('') + `<path d="M${x(mid.min)} 160V84" stroke="#14342b" stroke-width="2.5"/><text x="${x(mid.min)}" y="62" text-anchor="middle" font-size="42" font-family="Head" font-weight="600" fill="#14342b">${Math.round(mid.min)} minutes</text>`
const rounds = JSON.parse(fs.readFileSync(path.join(root, 'site/public/rounds.json'), 'utf8')).rounds.slice(0, 6).map((r) => `<tr><td>${r.round}</td><td class="n">${r.lists}</td><td class="n">${r.mistakes.length}</td><td class="n">${r.mistakes.filter((m) => m.fate === "paid").length}</td></tr>`).join('')
const html = fs.readFileSync(path.join(here, 'index.html'), 'utf8').replace('HEAD_FONT', font('familjen-grotesk')).replace('BODY_FONT', font('atkinson-hyperlegible-next')).replace('WAITS', chart).replace('ROUNDS', rounds).replace('PAGE', `data:image/png;base64,${fs.readFileSync(path.join(here, 'page.png'), 'base64')}`)
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); await page.setContent(html); await page.evaluate(() => document.fonts.ready)
const over = await page.$$eval('section', (all) => all.flatMap((s, i) => (s.scrollHeight > 900 || s.scrollWidth > 1600 ? [i + 1] : []))); if (over.length) console.log('too much on slide', over.join(', '))
await page.pdf({ path: path.join(here, 'breakeven.pdf'), width: '1600px', height: '900px', printBackground: true })
if (process.argv[2]) for (const [i, s] of (await page.$$('section')).entries()) await s.screenshot({ path: path.join(process.argv[2], `slide-${i + 1}.png`) })
await browser.close(); console.log(`breakeven.pdf, ${fs.statSync(path.join(here, 'breakeven.pdf')).size >> 10} KB`, mins.map((w) => Math.round(w.min)).join(' '))
