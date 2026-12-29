// Films a page one frame at a time. The page's clock only moves when a frame is taken, so nothing can stutter.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { setTimeout as rest } from 'node:timers/promises';
import { chromium } from '../../site/node_modules/playwright-core/index.mjs';
import { CHAPTERS, CLIPS, FPS, layout, plain } from './timing.mjs';
const HERE = import.meta.dirname.replaceAll('\\', '/'), SITE = `${HERE}/../../site`, W = 1280, H = 720, smooth = t => t * t * (3 - 2 * t);
const TYPES = { html: 'text/html', js: 'text/javascript', json: 'application/json', woff2: 'font/woff2', css: 'text/css', txt: 'text/plain; charset=utf-8', svg: 'image/svg+xml' };
/** Files of the stage, straight from disk. */
const serve = async r => { const p = new URL(r.request().url()).pathname, f = p.startsWith('/fonts/') ? `${SITE}/node_modules/@fontsource-variable/${p.slice(7)}` : p === '/gsap.js' ? `${SITE}/node_modules/gsap/dist/gsap.min.js` : p.startsWith('/repo/') ? `${HERE}/../../${p.slice(6)}` : HERE + p; if (!existsSync(f)) return r.fulfill({ status: 404, body: f }); await r.fulfill({ status: 200, contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(f) }); };
let browser; export const done = () => browser?.close();
export async function record(id, { url, warm = 1, draft = false, at: spot = [980, 620], pointer = true, bands = false, view: [w, h] = [W, H] }, act) {
  browser ??= await chromium.launch({ channel: 'chrome', headless: true, args: ['--hide-scrollbars', '--mute-audio'] });
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'], viewport: { width: w, height: h }, deviceScaleFactor: (draft ? 960 : 1920) / w, locale: 'en-GB', timezoneId: 'UTC', serviceWorkers: 'block' });
  await context.addInitScript({ path: `${HERE}/clock.js` }); await context.route('http://film.local/**', serve);
  const page = await context.newPage(), cdp = await context.newCDPSession(page), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready.then(() => 1));
  const { cues, starts, captions, total } = layout(id), chapter = CLIPS[id].card || CLIPS[id].quiet ? '' : CHAPTERS[CLIPS[id].ch]; let label = null;
  const step = c => page.evaluate(([ms, c, t]) => { window.__film.words(t); return window.__film.step(ms, c); }, [1000 / FPS, c, { chapter, step: label, bands, caption: CLIPS[id].quiet ? '' : captions.find(x => now() >= x.from && now() < x.to)?.text ?? '' }]);
  let frames = 0; const now = () => frames / FPS;
  for (let i = 0; i < warm * FPS; i++) await step(null);
  mkdirSync(`${HERE}/clips`, { recursive: true });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', `scale=${draft ? '960:540' : '1920:1080'}:flags=lanczos`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', draft ? '24' : '13', '-pix_fmt', 'yuv420p', '-threads', '2', `${HERE}/clips/${id}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const finished = new Promise((ok, no) => ff.on('close', c => (c === 0 ? ok() : no(new Error(`ffmpeg ended with ${c}`)))));
  let shown = pointer; const cursor = { x: spot[0], y: spot[1], press: 0 }, sounds = [];
  const frame = async () => {
    if (cursor.press > 0) cursor.press = cursor.press >= 1 ? 0 : Math.min(1, cursor.press + 1 / 14);
    await step(shown ? { ...cursor } : null);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: draft ? 70 : 95, optimizeForSpeed: true });
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
    frames++;
  };
  const centre = async (t, dx, dy) => { if (Array.isArray(t)) return { x: t[0], y: t[1] }; const b = await (typeof t === 'string' ? page.locator(t).first() : t).boundingBox(); if (!b) throw new Error(`${id}: nothing at ${t}`); return { x: b.x + b.width * dx, y: b.y + b.height * dy }; };
  const r = {
    page, now, show(on) { shown = on; }, sound(name, at = now()) { sounds.push({ at, sound: name }); },
    async wait(s) { for (let i = 0; i < Math.round(s * FPS); i++) await frame(); },
    async until(t) { while (now() < t - 0.001) await frame(); },
    /** Real time passes, the film's does not: used while the engine is computing. */
    async off(selector, most = 60) { const end = Date.now() + most * 1000; while (!(await page.locator(selector).count())) { if (Date.now() > end) throw new Error(`${id}: never saw ${selector}`); await rest(40); } await step(shown ? { ...cursor } : null); },
    async point(t, { dx = 0.5, dy = 0.5, s = 0.55 } = {}) { const from = { ...cursor }, to = await centre(t, dx, dy), n = Math.max(1, Math.round(s * FPS)); for (let i = 1; i <= n; i++) { const k = smooth(i / n); cursor.x = from.x + (to.x - from.x) * k; cursor.y = from.y + (to.y - from.y) * k; await page.mouse.move(cursor.x, cursor.y); await frame(); } },
    async press() { cursor.press = 0.01; sounds.push({ at: now(), sound: 'click' }); },
    async click(t, o) { await r.point(t, o); await r.press(); await page.mouse.down(); await page.mouse.up(); for (let i = 0; i < 3; i++) await frame(); },
    async drag(t, to, { s = 0.9, ...o } = {}) { await r.point(t, o); await r.press(); await page.mouse.down(); await r.point(to, { s }); await page.mouse.up(); },
    /** Scrolls the page to a height, slow at both ends. */
    async scroll(to, s = 1) { const from = await page.evaluate(() => scrollY), n = Math.round(s * FPS); for (let i = 1; i <= n; i++) { await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), from + (to - from) * smooth(i / n)); await frame(); } },
    /** The browser draws its own menus outside the page, so the choice is made on the click. */
    async choose(t, v, o) { await r.point(t, o); await r.press(); await (typeof t === 'string' ? page.locator(t).first() : t).selectOption(v); for (let i = 0; i < 4; i++) await frame(); },
    async type(s, perSecond = 14) { let due = 0; for (const ch of s) { await page.keyboard.type(ch); sounds.push({ at: now(), sound: 'key' }); due += FPS / perSecond; while (due >= 1) { await frame(); due--; } } },
    /** When a word is said, in this scene's own seconds. */
    at(word, nth = 1, line = CLIPS[id].lines[0]) { const hit = cues[line].filter(({ w }) => plain(w) === word)[nth - 1]; if (!hit) throw new Error(`${id}: no "${word}" number ${nth} in ${line}`); return hit.s; },
    total, step(n, name) { label = n ? [n, name] : null; },
    go: cue => page.evaluate(c => window.go(c), cue),
  };
  let failed = null; try { await act(r); if (now() > total + 0.05) console.log(`${id}: ran ${(now() - total).toFixed(2)} s over`); await r.until(total); } catch (e) { failed = e; await page.screenshot({ path: `${HERE}/out/${id}-failed.png` }).catch(() => {}); }
  ff.stdin.end(); await finished; writeFileSync(`${HERE}/clips/${id}.json`, JSON.stringify({ seconds: now(), starts, sounds, errors, draft }, null, 1)); await context.close();
  console.log(`${id}: ${now().toFixed(1)} s`, errors.slice(0, 4)); if (failed) throw failed;
}
