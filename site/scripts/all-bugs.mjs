/** Every hidden mistake on the page must be caught by the list it comes with. */
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width: 390, height: 844 } }); let bad = 0
p.on('pageerror', (e) => { bad++; console.log('PAGE', e.message) }); await p.goto(process.env.URL ?? 'http://127.0.0.1:4173/'); await p.waitForSelector('.play')
const n = Number(process.argv[2] ?? 5)
for (let i = 0; i < n; i++) { const t = Date.now(); await p.click('.play'); await p.waitForSelector('.result', { timeout: 60000 }); const s = await p.innerText('.answer'), off = /went missing|came from nowhere/.test(s); if (!off) bad++; console.log(off ? 'ok ' : 'DUD', Date.now() - t, s.replace(/\n+/g, ' ')); if (i === 1) { await p.waitForTimeout(2200); await p.screenshot({ path: 'tmp/390-view.png' }) } if (i === n - 1) break; await p.click('.plain') }
await b.close(); process.exit(bad ? 1 : 0)
