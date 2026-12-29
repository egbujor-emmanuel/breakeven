/** Accessibility rules on both papers, before and after a play, with reduced motion and only the keyboard. */
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from 'playwright-core'
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'), b = await chromium.launch({ channel: 'chrome', headless: true })
let bad = 0
const run = async (p, when) => { await p.evaluate(axe); const r = await p.evaluate(() => axe.run()); bad += r.violations.length; console.log(when, r.passes.length, 'rules pass,', r.violations.length, 'fail'); for (const v of r.violations) console.log('  ', v.id, v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' ' + n.failureSummary.slice(0, 160))) }
const p = await b.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }); await p.goto(process.env.URL ?? 'http://127.0.0.1:4173/'); await p.waitForSelector('[data-ready]'); await p.waitForTimeout(400)
const paper = async (when) => { await run(p, `white paper, ${when}`); await p.click('.head nav button'); await p.waitForTimeout(500); await run(p, `blueprint, ${when}`); await p.click('.head nav button'); await p.waitForTimeout(500) }
await paper('start')
await p.focus('.lede button'); await p.keyboard.press('Enter'); await p.waitForSelector('.said.result', { timeout: 60000 }); await p.waitForTimeout(400); await paper('played with the keyboard')
await b.close(); process.exit(bad ? 1 : 0)
