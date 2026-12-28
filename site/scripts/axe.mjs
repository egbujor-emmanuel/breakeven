/** Accessibility rules, before and after a play, and with reduced motion. */
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from 'playwright-core'
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'), b = await chromium.launch({ channel: 'chrome', headless: true })
let bad = 0
const run = async (p, when) => { await p.evaluate(axe); const r = await p.evaluate(() => axe.run()); bad += r.violations.length; console.log(when, r.passes.length, 'rules pass,', r.violations.length, 'fail'); for (const v of r.violations) console.log('  ', v.id, v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' ' + n.failureSummary.slice(0, 160))) }
const p = await b.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }); await p.goto(process.env.URL ?? 'http://127.0.0.1:4173/'); await p.waitForSelector('.moved'); await run(p, 'start')
await p.locator('.views label').nth(1).click(); await p.waitForSelector('.words'); await run(p, 'report, word for word')
await p.focus('.play'); await p.keyboard.press('Enter'); await p.waitForSelector('.result', { timeout: 60000 }); await p.waitForTimeout(300); await run(p, 'played with the keyboard')
console.log('reduced motion: sheet turned', await p.evaluate(() => getComputedStyle(document.querySelector('.load')).transform), '| beam', await p.evaluate(() => getComputedStyle(document.querySelector('.plank')).transform)); await b.close(); process.exit(bad ? 1 : 0)
