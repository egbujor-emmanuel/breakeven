/** Draws every icon size from the one drawing, and the share card from the page itself. The preview server must be running. */
import fs from 'node:fs'
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', headless: true }), svg = fs.readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8'), out = (n) => new URL(`../public/${n}`, import.meta.url)
for (const n of [32, 180, 192, 512]) { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${n >= 180 ? svg.replace(' rx="6"', '') : svg}`); fs.writeFileSync(out(`icon-${n}.png`), await p.screenshot({ omitBackground: true })); await p.close() }
const p = await b.newPage({ viewport: { width: 1200, height: 630 } }); await p.goto('http://127.0.0.1:4173/'); await p.click('.play'); await p.waitForSelector('.result', { timeout: 60000 }); await p.addStyleTag({ content: '.lede,.controls{display:none!important}.hero{padding-top:6px!important}' }); await p.waitForTimeout(2600); fs.writeFileSync(out('og.png'), await p.screenshot()); await b.close()
