/** The pictures in the README, taken from the real page playing the real code.
 * URL=http://127.0.0.1:4173/ node scripts/pictures.mjs still|moving   (moving needs ffmpeg) */
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { chromium } from 'playwright-core'

const PAGE = process.env.URL ?? 'http://127.0.0.1:4173/'
const OUT = '../docs/images'
const WIDTH = 1280
const HEIGHT = 720

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--hide-scrollbars'] })
const open = async (more = {}) => {
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, locale: 'en-GB', timezoneId: 'UTC', ...more })
  return context.newPage()
}

async function still() {
  const p = await open({ deviceScaleFactor: 1.5 })
  const save = (name, clip) => p.screenshot({ path: `${OUT}/${name}.png`, ...(clip ? { clip } : {}) })
  const scrollTo = async (css, gap) => {
    await p.evaluate(([q, g]) => window.scrollTo({ top: document.querySelector(q).getBoundingClientRect().top + scrollY - g, behavior: 'instant' }), [css, gap])
    await p.waitForTimeout(1900)
  }
  const around = async (css, side) => {
    const r = await p.locator(css).first().boundingBox()
    const x = Math.max(0, r.x - side)
    return { x, y: r.y, width: Math.min(WIDTH - x, r.width + side * 2), height: Math.min(p.viewportSize().height - r.y, r.height) }
  }
  await p.goto(PAGE)
  await p.waitForSelector('[data-ready]')
  await p.waitForTimeout(2000)
  await p.click('.lede .play')
  await p.waitForSelector('.said.result', { timeout: 60000 })
  await p.waitForTimeout(1800)
  await p.click('.head nav button') // the blueprint paper
  await p.mouse.move(640, 5)
  await p.waitForTimeout(1500)
  await save('social', { x: 0, y: 66, width: WIDTH, height: WIDTH / 2 })
  await p.click('.head nav button')
  await p.mouse.move(640, 5)
  await p.waitForTimeout(1500)
  await p.setViewportSize({ width: WIDTH, height: 1100 })
  for (const [name, css, side] of [['books', '.plate', 0], ['report', '.paper', 0], ['rounds', '.caliper', 20]]) {
    await scrollTo(css, 90)
    await save(name, await around(css, side))
  }
  await p.setViewportSize({ width: WIDTH, height: HEIGHT })
  await scrollTo('.layers', 60)
  await save('round')
  const art = await p.locator('.layers svg').first().boundingBox()
  await save('sheets', { x: art.x, y: Math.max(66, art.y), width: art.width, height: Math.min(HEIGHT - Math.max(66, art.y), art.height) })
  // The word alone, wide, for the front of the deck.
  await p.setViewportSize({ width: 1600, height: 900 })
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await p.addStyleTag({ content: '.head, .title, .lede, .hint { visibility: hidden }' })
  await p.waitForTimeout(2500)
  await save('word')
}

/** One frame at a time, on a clock that moves only when a frame is taken, so the recording cannot stutter. */
async function moving() {
  const FPS = 12
  const dir = 'tmp/gif'
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const p = await open()
  await p.addInitScript({ path: '../video/film/clock.js' })
  await p.goto(PAGE)
  let count = 0
  let at = [760, 640]
  const step = (pointer) => p.evaluate(([ms, c]) => window.__film.step(ms, c), [1000 / FPS, pointer])
  const frame = async (press = 0) => {
    await step({ x: at[0], y: at[1], press })
    await p.screenshot({ path: `${dir}/${String(count++).padStart(3, '0')}.png` })
  }
  const frames = async (n) => { for (let i = 0; i < n; i++) await frame() }
  const glide = async (to, n) => {
    const from = at
    for (let i = 1; i <= n; i++) {
      const k = i / n, eased = k * k * (3 - 2 * k)
      at = from.map((v, j) => v + (to[j] - v) * eased)
      await frame()
    }
  }
  for (let i = 0; i < 40; i++) await step(null)
  const button = await p.locator('.lede .play').boundingBox()
  await frames(5)
  await glide([button.x + button.width * 0.6, button.y + button.height * 0.6], 8)
  await p.click('.lede .play')
  for (const press of [0.3, 0.6, 0.9]) await frame(press)
  await frames(6)
  while (!(await p.locator('.said.result').count())) await new Promise((done) => setTimeout(done, 60)) // the page's own clock stands still here
  await glide([1000, 690], 8)
  await frames(40)
  const palette = 'scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=48:stats_mode=full[p];[b][p]paletteuse=dither=none'
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%03d.png`, '-vf', palette, '-loop', '0', `${OUT}/play.gif`])
}

mkdirSync(OUT, { recursive: true })
try {
  await (process.argv[2] === 'moving' ? moving() : still())
} finally {
  await browser.close()
}
