// node scenes.mjs <scene ...> [--draft]
import { record, done, lengthOf } from './record.mjs';
const args = process.argv.slice(2), draft = args.includes('--draft'), PAGE = 'http://127.0.0.1:4174/', stage = s => ({ url: `http://film.local/stage.html?s=${s}`, draft, warm: 0.4 }), site = { url: PAGE, draft };
const GAP = 0.28, L = lengthOf;
const step = (n, what, i = 0) => `[aria-label="Step ${n}, ${what}"] >> nth=${i}`;
const played = async r => { await r.wait(0.35); await r.off('.result'); };
const SCENES = {
  // Dave's coins never return; then what we hid.
  async hook(r) {
    await r.wait(0.35); let v = r.say('s1-0'); await r.point(step(1, 'who'), { s: 0.4 }); await r.point(step(1, 'amount', 0), { s: 0.45 }); await r.until(v.when('thirty') - 0.35); await r.point(step(1, 'amount', 1), { s: 0.35 }); await r.until(v.end + 0.12);
    v = r.say('s1-1'); await r.point('.editor li:nth-child(3) .sentence', { dx: 0.4, s: 0.4 }); await r.until(v.end - 0.25); await r.click('.play', { s: 0.6 }); await played(r); r.sound('stamp', r.now() + 0.15);
    await r.wait(0.1); v = r.say('s1-2'); await r.wait(0.6); await r.point('.result', { dx: 0.25, s: 0.6 }); await r.until(v.end + 0.75);
    v = r.say('s2-0'); await r.point('thead th:nth-child(3)', { s: 0.8 }); await r.until(v.end + GAP);
    v = r.say('s2-1'); await r.point('.answer .next', { dx: 0.62, dy: 0.3, s: 0.8 }); await r.until(v.when('nobody')); await r.point('td.out', { s: 0.9 }); await r.until(v.end + 0.45);
  },
  async releases(r) {
    const a = 0.3, b = a + L('s3-0') + GAP, c = b + L('s3-1') + GAP, at = (id, t0, f) => t0 + L(id) * f;
    await r.go({ tags: a + 0.7, keys: b, sign: at('s3-1', b, 0.22), waits: at('s3-1', b, 0.55), mid: at('s3-1', b, 0.8) });
    await r.until(a); r.say('s3-0'); for (let i = 0; i < 13; i++) r.sound('key', a + 0.7 + i * 0.17); await r.point([150, 236], { s: 0.6 }); await r.point([1090, 236], { s: 2.2 }); await r.until(b); r.say('s3-1'); await r.point('#k1', { dx: 0.8, s: 0.6 }); await r.until(at('s3-1', b, 0.38)); await r.point('#k2', { dx: 0.8, s: 0.4 }); await r.until(at('s3-1', b, 0.62)); r.sound('pop', at('s3-1', b, 0.8)); await r.point('#mid', { dy: 0.85, s: 0.6 }); await r.until(c); const v = r.say('s3-2'); await r.point([820, 610], { s: 1.2 }); await r.until(v.end + 0.4);
  },
  // The page moves on to two real releases.
  async answer(r) {
    await r.wait(0.25); let v = r.say('s4-0'); await r.choose('.controls select', '507-508', { s: 0.7 }); await r.until(v.end + GAP - 0.1);
    v = r.say('s4-1'); await r.click('.play', { s: 0.6 }); await played(r); await r.until(v.when('on the old')); await r.point('thead th:nth-child(2)', { s: 0.5 }); await r.until(v.when('and the new')); await r.point('thead th:nth-child(3)', { s: 0.45 }); await r.until(v.when('answers')); await r.point('.result', { dx: 0.3, s: 0.7 }); await r.until(v.end + GAP);
    v = r.say('s4-2'); await r.point('tbody tr:nth-child(6) td:last-child', { s: 0.6 }); await r.until(v.when('do the books')); await r.point('tbody tr:nth-child(3) td:last-child', { s: 0.6 }); await r.until(v.end + 0.45);
  },
  async compare(r) {
    const a = 0.3, b = a + L('s5-0') + GAP, c = b + L('s5-1') + GAP, d = c + L('s5-2') + GAP;
    await r.go({ type: a + 0.15, typeFor: 1.9, out: b, marks: [['subnet 2 was out', c + 0.3], ['subnet 3 was out', c + 0.3], ['Books balance.', d + 0.1]] });
    await r.until(a); r.say('s5-0'); for (let i = 0; i < 24; i++) r.sound('key', a + 0.15 + i * 0.079); await r.point([640, 90], { s: 1.2 }); await r.until(b); r.say('s5-1'); r.sound('pop', b); await r.point(await r.page.evaluate(() => window.lineOf('v507 -> v508')), { dx: 0.13, s: 0.7 }); await r.until(c); r.say('s5-2'); await r.point(await r.page.evaluate(() => window.lineOf('subnet 2 was out')), { dx: 0.735, s: 0.7 }); await r.until(c + L('s5-2') * 0.55); await r.point(await r.page.evaluate(() => window.lineOf('subnet 3 was out')), { dx: 0.735, s: 0.5 }); await r.until(d - 0.35); await r.point(await r.page.evaluate(() => window.lineOf('Books balance.')), { dx: 0.135, dy: 0.9, s: 0.6 }); await r.until(d); const v = r.say('s5-3'); r.sound('pop', d + 0.1); await r.until(v.end + 0.6);
  },
  async tryit(r) {
    await r.wait(0.25); let v = r.say('s6-0'); await r.point('h1', { dx: 0.5, s: 0.8 }); await r.until(v.end + GAP - 0.15);
    v = r.say('s6-1'); await r.choose(step(1, 'who'), 'Eve', { s: 0.45 }); await r.until(v.when('change the amount') - 0.1); await r.click(step(1, 'amount', 1), { s: 0.35 }); await r.page.keyboard.press('Control+A'); await r.type('50', 9); await r.until(v.when('and press') - 0.05); await r.click('.play', { s: 0.5 }); await played(r); r.sound('stamp', r.now() + 0.15); await r.until(Math.max(v.end + 0.25, r.now() + 0.5));
    v = r.say('s6-2'); await r.point('.result', { dx: 0.25, s: 0.6 }); await r.until(v.end + 1.1);
  },
  async lock(r) {
    const a = 0.3, b = a + L('s7-0') + GAP, w = f => b + L('s7-1') * f;
    await r.go({ type: a + 0.5, typeFor: 1.7, log: [b - 0.35, w(0.45)], list: b + 0.1, chain: w(0.5), opens: w(0.78) });
    await r.until(a); r.say('s7-0'); for (let i = 0; i < 22; i++) r.sound('key', a + 0.5 + i * 0.077); await r.point('#term', { dx: 0.5, dy: 0.25, s: 1.2 }); await r.until(b); const v = r.say('s7-1'); r.sound('pop', b + 0.1); await r.point('.act:nth-child(1)', { s: 0.8 }); await r.point('.act:nth-child(2)', { s: 0.7 }); await r.until(w(0.45)); r.sound('pop', w(0.5)); await r.point('#hex', { dy: 0.35, s: 0.7 }); await r.until(w(0.76)); r.sound('stamp', w(0.78)); await r.point('#opens', { dx: 0.75, s: 0.6 }); await r.until(v.end + 0.5);
  },
  async open(r) {
    const a = 0.3, b = a + L('s8-0') + 0.1, c = b + L('s8-1') + GAP, caught = Array.from({ length: 8 }, (_, i) => c + 0.9 + (i < 3 ? i * 0.45 : 0.9 + (i - 2) * 0.18));
    await r.go({ num: a + 0.15, open: a + 1.55, copies: b + 0.8, caught, burn: c + 1.9 });
    await r.until(a); r.say('s8-0'); r.sound('pop', a + 0.15); await r.point('#num', { dx: 0.4, dy: 0.7, s: 0.7 }); await r.until(a + 1.3); r.sound('stamp', a + 1.55); await r.point('.entry >> nth=1', { s: 0.7 }); await r.until(b); r.say('s8-1'); await r.point('#num', { dx: 0.5, dy: 0.7, s: 0.6 }); await r.until(b + 1.1); await r.point('#c13', { s: 0.7 }); await r.until(c); const v = r.say('s8-2'), spots = await r.page.evaluate(() => window.spot);
    for (const [i, s] of spots.entries()) { r.sound('pop', caught[i]); if (i > 2) continue; await r.point(`#c${s}`, { dy: 0.8, s: Math.max(0.3, Math.min(0.7, caught[i] - r.now())) }); } await r.until(v.end + 0.7);
  },
  async attacks(r) {
    const S = ['s9-0', 's9-1', 's9-2'], at = []; let t = 0.4; for (const s of S) { at.push(t); t += L(s) + 0.45; }
    await r.go({ type: at.map(x => x), out: at.map(x => x + 1.0) }); for (const [i, s] of S.entries()) { await r.until(at[i]); r.say(s); for (let k = 0; k < 9; k++) r.sound('key', at[i] + k * 0.085); await r.wait(0.35); r.sound('pop', at[i] + 1); await r.point('#a' + i, { dx: 0.5, dy: 0.95, s: 0.65 }); } await r.until(t + 0.1);
  },
  async live(r) {
    await r.page.evaluate(() => { const s = document.querySelector('section:has(#rounds)'); window.scrollTo({ top: s.getBoundingClientRect().top + scrollY - 90, behavior: 'instant' }); }); const row = r.page.locator('.rounds tbody tr').last(), cell = n => row.locator('td').nth(n);
    await r.wait(0.3); let v = r.say('s10-0'); await r.point([430, 112], { s: 0.9 }); await r.until(v.end + GAP); v = r.say('s10-1'); await r.point(row.locator('th'), { s: 0.6 }); await r.until(v.when('forty-eight') - 0.3); await r.point(cell(0), { dx: 0.75, s: 0.4 }); await r.until(v.when('eight hidden') - 0.25); await r.point(cell(1), { dx: 0.75, s: 0.4 }); await r.until(v.end + GAP); v = r.say('s10-2'); await r.point(cell(2), { dx: 0.75, s: 0.4 }); await r.until(v.when('different') - 0.3); await r.point(cell(3), { dx: 0.75, s: 0.4 }); await r.until(v.end + 0.5);
  },
  async contest(r) {
    const a = 0.3, b = a + L('s11-0') + 0.35, c = b + L('s11-1') + GAP; await r.go({ one: b + 1.6, crowd: c + 0.45 });
    await r.until(a); r.say('s11-0'); await r.point('#q', { dx: 0.7, s: 0.7 }); await r.until(b); r.say('s11-1'); await r.until(b + 1.6); await r.point('#one .track', { dx: 0.13, dy: 1.15, s: 1 }); r.sound('pop', b + 2.9); await r.until(c); const v = r.say('s11-2'); await r.point('#crowd .track', { dx: 0.22, dy: 1.15, s: 1 }); r.sound('pop', c + 1.75); await r.until(v.end + 0.9);
  },
  async end(r) { const a = 0.45, b = a + L('s12-0') + 0.4; await r.go({ level: 0.1, line: b, net: b + 1.6 }); r.sound('stamp', 0.12); await r.until(a); r.say('s12-0'); await r.until(b); const v = r.say('s12-1'); await r.until(v.end + 1.8); },
};
const ON_SITE = ['hook', 'answer', 'tryit', 'live'], want = args.filter(a => !a.startsWith('--'));
for (const n of want.length ? want : Object.keys(SCENES)) await record(n, { ...(ON_SITE.includes(n) ? site : stage(n)), pointer: n !== 'end', ...(n === 'live' ? { view: [960, 540], at: [760, 440] } : {}) }, SCENES[n]);
await done();
