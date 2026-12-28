/** Opens the built page in a private Chrome, plays, and takes pictures. node scripts/look.mjs [width] */
import { chromium } from 'playwright-core'
const width = Number(process.argv[2] ?? 1440), b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width, height: width < 700 ? 844 : 900 } })
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300))); p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 300)))
const t = Date.now(); await p.goto(process.env.URL ?? 'http://127.0.0.1:4173/'); await p.waitForSelector('.play'); await p.screenshot({ path: `tmp/${width}-start.png` })
await p.click('.play'); await p.waitForSelector('.result', { timeout: 60000 }); console.log('first result', Date.now() - t, 'ms:', await p.innerText('.answer')); await p.waitForTimeout(2600); await p.screenshot({ path: `tmp/${width}-played.png`, fullPage: true })
const t2 = Date.now(); await p.click('.play'); await p.waitForSelector('.result', { timeout: 60000 }); console.log('again', Date.now() - t2, 'ms')
for (const v of process.argv.slice(3)) { await p.selectOption('.controls select', v); const s = Date.now(); await p.click('.play'); await p.waitForSelector('.result', { timeout: 90000 }); console.log(v, Date.now() - s, 'ms:', (await p.innerText('.answer')).replace(/\n/g, ' ')); await p.waitForTimeout(900); await p.screenshot({ path: `tmp/${width}-${v}.png`, fullPage: true }) }
console.log('sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await b.close()
