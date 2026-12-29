/** Opens the built page in a private Chrome, plays, and takes pictures. node scripts/look.mjs [width] [pair ...]
 *  Pairs are 600-601, 507-508 and 602-603. Each is checked for sideways scroll and console errors. */
import { chromium } from 'playwright-core'
const width = Number(process.argv[2] ?? 1440), b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width, height: width < 700 ? 844 : 900 } })
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300))); p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 300)))
const top = () => p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })), play = async (what) => { const t = Date.now(); await p.click('.lede .play'); await p.waitForSelector('.said:not(.result)', { timeout: 5000 }).catch(() => {}); await p.waitForSelector('.said.result', { timeout: 90000 }); console.log(what, Date.now() - t, 'ms:', await p.innerText('.said'), '| sideways', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await p.waitForTimeout(1900); await p.screenshot({ path: `tmp/${width}-${what}.jpg`, type: 'jpeg' }) }
await p.goto(process.env.URL ?? 'http://127.0.0.1:4173/'); await p.waitForSelector('[data-ready]'); await p.waitForTimeout(900); await p.screenshot({ path: `tmp/${width}-start.jpg`, type: 'jpeg' })
await play('hidden'); await play('again')
for (const v of process.argv.slice(3)) { await p.selectOption('.controls select', v); await top(); await p.waitForTimeout(400); await play(v) }
await p.locator('section:has(#rounds)').scrollIntoViewIfNeeded(); await p.waitForTimeout(1500); await p.screenshot({ path: `tmp/${width}-rounds.jpg`, type: 'jpeg' }); await b.close()
