// node scenes.mjs <scene ...> [--draft]
import { readFileSync } from 'node:fs';
import { record, done } from './record.mjs';
import { CLIPS } from './timing.mjs';
const args = process.argv.slice(2), draft = args.includes('--draft'), PAGE = 'http://127.0.0.1:4181/';
const field = (n, what, i = 0) => `[aria-label="Step ${n}, ${what}"] >> nth=${i}`;
/** The page plays the list: nothing is filmed while the engine works. */
const play = async (r, s = 0.5) => { await r.click('.about .play', { s }); await r.wait(0.3); await r.off('.about .verdict.result'); };
/** Puts a part of the page just under the chapter line. */
const top = (r, css, gap = 86) => r.page.evaluate(([q, g]) => { const e = document.querySelector(q); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - g, behavior: 'instant' }); }, [css, gap]);
const keys = (r, from, n, secs) => { for (let i = 0; i < n; i++) r.sound('key', from + (i * secs) / n); };
const SCENES = {
  // Dave's coins never return; then what we hid.
  async dave(r) {
    const p2 = (w, n) => r.at(w, n, 'p2'); await top(r, '.controls', 92); await r.until(r.at('dave')); await r.point(field(1, 'who'), { s: 0.5 }); await r.until(r.at('borrows')); await r.point(field(1, 'amount', 0), { s: 0.45 }); await r.until(r.at('thirty') - 0.35); await r.point(field(1, 'amount', 1), { s: 0.35 });
    await r.until(r.at('pays') - 0.2); await r.point('.editor li:nth-child(3) .sentence', { dx: 0.4, s: 0.45 }); await r.until(r.at('back') + 0.1); await play(r, 0.45); r.sound('stamp', r.now() + 0.15);
    await r.until(Math.max(r.at('never') - 0.2, r.now())); await r.point('.books .out', { dx: 0.3, dy: 1.1, s: 0.5 });
    await r.until(p2('real') - 0.3); await r.point('.books thead th:nth-child(3)', { dx: 0.6, dy: 0.75, s: 0.7 }); await r.until(p2('wrong') - 0.3); await r.point('.about > div p', { dx: 0.6, dy: 0.75, s: 0.7 });
    // Back to the drawing: one block now stands above the rest, by the amount that is gone.
    await r.until(p2('nobody') - 0.35); await r.scroll(0, 1.5); r.sound('stamp', r.now()); await r.point([1100, 632], { s: 0.6 });
  },
  async people(r) {
    await r.go({ sign: r.at('sign') - 0.15, tags: r.at('december'), waits: r.at('six') - 0.05, fast: r.at('eleven') + 0.1, dave: r.at('dave') });
    r.sound('stamp', 0.45); r.sound('stamp', 0.65); await r.until(r.at('keyholder') - 0.3); await r.point('#kh', { dy: 0.3, s: 0.6 }); r.sound('pop', r.at('sign') - 0.15); await r.until(r.at('december') - 0.1); for (let i = 0; i < 13; i++) r.sound('key', r.at('december') + i * 0.13);
    await r.point('.day >> nth=0', { s: 0.5 }); await r.point('.day >> nth=12', { s: 1.7 }); await r.until(r.at('six') + 0.1); await r.point('.chip >> nth=0', { dy: 0.8, s: 0.5 }); await r.until(r.at('eleven')); await r.point('.chip >> nth=5', { dy: 0.8, s: 0.8 }); await r.until(r.at('dave') - 0.1); r.sound('pop', r.at('dave')); await r.point('#dv', { dy: 0.3, s: 0.7 });
  },
  async write(r) {
    r.go({ checks: r.at('checks') - 0.1, three: r.at('three') - 0.35, one: r.at('step') - 0.1, marks: [['stakes', r.at('stake')], ['borrows', r.at('borrow')], ['pays back', r.at('pay')], ['wait', r.at('wait')]] });
    for (let i = 0; i < 3; i++) r.sound('pop', r.at('three') - 0.35 + i * 0.22); await r.until(r.at('step') - 0.05); r.step(1, 'Write it down'); await r.until(r.at('people')); await r.point('.one >> nth=0', { dy: 0.35, s: 0.7 });
    for (const [w, q] of [['stake', '.one:nth-child(3) li:nth-child(3)'], ['borrow', '.one:nth-child(1) li:nth-child(1)'], ['pay', '.one:nth-child(1) li:nth-child(3)'], ['wait', '.one:nth-child(1) li:nth-child(4)']]) { r.sound('key', r.at(w)); await r.until(r.at(w) - 0.3); await r.point(q, { dx: 0.7, s: 0.28 }); }
  },
  async twice(r) {
    const old = r.at('once'), next = r.at('once', 2); r.step(2, 'Play it twice'); await r.go({ old, next }); await r.until(r.at('play') - 0.1); await r.point('#list', { dx: 0.8, dy: 0.7, s: 0.6 }); await r.until(old - 0.1); r.sound('pop', old); r.sound('stamp', old + 0.3); await r.point('#old .plan', { dx: 0.8, s: 0.6 }); await r.until(next - 0.1); r.sound('pop', next); r.sound('stamp', next + 0.3); await r.point('#new .plan', { dx: 0.8, s: 0.6 });
  },
  // The page's own report on a real pair of releases.
  async compare(r) {
    r.step(3, 'Compare'); await top(r, '.report', 96); await r.until(r.at('books') - 0.6); await r.point('.paper h4 >> nth=0', { dx: 0.12, dy: 1.7, s: 0.6 }); await r.until(r.at('whose') - 0.1); await r.point('.moved mark >> nth=0', { dy: 0.9, s: 0.5 }); await r.until(r.at('changes') - 0.25); await r.point('.moved mark >> nth=1', { dy: 0.9, s: 0.5 }); await r.wait(0.5); await r.point('.moved mark >> nth=3', { dy: 0.9, s: 0.5 });
  },
  async read(r) {
    const k2 = (w, n) => r.at(w, n, 'k2'), a = r.at('one') + 0.1, b = k2('two') - 0.1; await r.go({ type: a, typeFor: 1.9, out: b, marks: [['subnet 2 was out', k2('slightly')], ['subnet 3 was out', k2('slightly')], ['Books balance.', k2('exact')]] });
    await r.until(r.at('one')); r.step(1, 'Run one command'); keys(r, a, 24, 1.9); await r.point('.cmd', { dx: 0.85, dy: 0.9, s: 1.6 }); await r.until(b); r.step(2, 'Read one page'); r.sound('pop', b); const line = async s => await r.page.evaluate(x => window.lineOf(x), s);
    await r.until(k2('real')); await r.point(await line('v507 -> v508'), { dx: 0.14, s: 0.6 }); await r.until(k2('slightly') - 0.35); await r.point(await line('subnet 2 was out'), { dx: 0.62, dy: 0.8, s: 0.5 }); await r.until(k2('new') - 0.1); await r.point(await line('subnet 3 was out'), { dx: 0.62, dy: 0.8, s: 0.45 }); await r.until(k2('exact') - 0.1); await r.point(await line('Books balance.'), { dx: 0.15, dy: 0.9, s: 0.5 });
  },
  async decide(r) {
    r.step(3, 'Decide'); await r.go({ ask: r.at("don't") - 0.2, first: r.at('ask') }); await r.until(r.at('books') - 0.4); await r.point('#ok h2', { dx: 0.4, dy: 0.8, s: 0.5 }); await r.until(r.at("don't") - 0.2); r.sound('pop'); await r.until(r.at('first')); await r.point('#ask h2', { dx: 0.36, dy: 1.12, s: 0.7 }); r.sound('stamp', r.at('ask'));
  },
  async lock(r) {
    const a = r.at('one') + 0.1, list = r.at('lists') - 0.3, chain = r.at('lock') - 0.1, opens = r.at('random') - 0.2; await r.go({ type: a, typeFor: 1.2, log: [list - 0.2, chain - 0.1], list, chain, opens });
    await r.until(r.at('one')); r.step(1, 'Lock your lists'); keys(r, a, 16, 1.2); await r.point('#term', { dx: 0.5, dy: 0.25, s: 0.9 }); r.sound('pop', list); await r.until(list); await r.point('.act:nth-child(1)', { s: 0.5 }); await r.until(chain); r.sound('pop', chain); await r.point('#hex', { dy: 0.35, s: 0.7 }); await r.until(opens); r.sound('stamp', opens); await r.point('#opens', { dx: 0.75, s: 0.6 });
  },
  async open(r) {
    const num = r.at('number') - 0.1, open = r.at('opens'), copies = r.at('mistakes') - 0.3; r.step(2, 'Everything opens'); await r.go({ num, open, copies }); r.sound('pop', num); await r.until(num); await r.point('#num', { dx: 0.4, dy: 0.7, s: 0.6 }); r.sound('stamp', open); await r.until(open); await r.point('.entry >> nth=1', { s: 0.6 }); await r.until(copies); r.sound('pop', copies); await r.point('#c18', { s: 0.7 });
  },
  async paid(r) {
    const n = await r.page.evaluate(() => window.spot.length), a = r.at('first'), caught = Array.from({ length: n }, (_, i) => a + i * Math.min(0.45, (r.at('paid') - a) / n)), type = [r.at('copy') - 0.2, r.at('send') - 0.2], out = [r.at('thrown') - 0.2, r.at('pays') - 0.2]; r.step(3, 'First to catch it is paid');
    await r.go({ caught, type, out }); const spots = await r.page.evaluate(() => window.spot); for (const [i, s] of spots.entries()) { await r.until(caught[i] - 0.32); await r.point('#c' + s, { dy: 0.85, s: 0.3 }); r.sound('pop', caught[i]); }
    for (const i of [0, 1]) { await r.until(type[i]); keys(r, type[i], 9, 0.7); await r.point('#k' + i, { dx: 0.6, dy: 0.9, s: 0.5 }); await r.until(out[i] - 0.3); r.sound('pop', out[i]); await r.point('#a' + i, { dx: 0.72, dy: 0.95, s: 0.5 }); }
  },
  async live(r) {
    await top(r, '#rounds', 118); const n = JSON.parse(readFileSync('data/stage.json', 'utf8')).round.n, all = await r.page.evaluate(async () => (await (await fetch('/rounds.json')).json()).rounds.map(x => x.round).sort((a, b) => a - b).slice(-14)), i = all.indexOf(n); if (i < 0) throw new Error(`round ${n} is not on the page`);
    await r.until(r.at('test')); await r.point('.wide-text', { dx: 0.62, dy: 0.18, s: 0.7 }); await r.until(r.at('validator')); await r.point('.wide-text', { dx: 0.3, dy: 0.5, s: 0.5 });
    // The measure is closed around the one round the voice is about, and the page counts it.
    const g = await r.page.locator('.grid').boundingBox(), x = k => g.x + (g.width / all.length) * k, y = g.y + g.height + 6; await r.until(r.at('round') - 2.2); await r.drag('.jaw >> nth=1', [x(i + 1), y], { dy: 0.96, s: 0.8 }); await r.drag('.jaw >> nth=0', [x(i), y], { dy: 0.96, s: 0.8 }); r.sound('pop');
    await r.until(r.at('caught') - 0.1); await r.point('#rounds', { dx: 0.12, dy: 1.05, s: 0.6 }); const at = await r.page.evaluate(k => [...document.querySelectorAll('.grid rect')].findIndex((e, j) => j >= k * 40 && e.getAttribute('fill') === 'var(--hot)'), i); await r.until(r.at('earlier') - 0.5); if (at >= 0) await r.point(`.grid svg > rect >> nth=${at}`, { dy: 0.9, s: 0.6 });
  },
  async wallet(r) { const rows = r.at('paid') - 0.4; await r.go({ rows }); const n = await r.page.locator('.row').count(); for (let i = 0; i < n; i++) r.sound('pop', rows + i * 0.25); await r.until(rows); await r.point('.row >> nth=0', { dx: 0.78, s: 0.5 }); await r.wait(0.2); await r.point(`.row >> nth=${n - 1}`, { dx: 0.78, s: 0.8 }); },
  async contest(r) {
    const one = r.at('general'), crowd = r.at('four'); await r.go({ one, crowd }); await r.until(0.6); await r.point('#q', { dx: 0.7, s: 0.6 }); await r.until(one); await r.point('#one .track', { dx: 0.2, dy: 1.15, s: 1 }); r.sound('pop', one + 1.2); await r.until(crowd); await r.point('#crowd .track', { dx: 0.3, dy: 1.15, s: 1 }); r.sound('pop', crowd + 1.2);
  },
  async tryit(r) {
    await top(r, '.controls', 92); await r.until(r.at('change') - 0.3); await r.choose(field(1, 'who'), 'Eve', { s: 0.4 }); await r.until(r.at('change', 2) - 0.1); await r.click(field(1, 'amount', 1), { s: 0.35 }); await r.page.keyboard.press('Control+A'); await r.type('50', 9); await r.until(r.at('press') - 0.3); await play(r, 0.4); r.sound('stamp', r.now() + 0.15); await r.wait(0.4); await r.point('.about .verdict', { dx: 0.4, dy: 0.9, s: 0.5 });
    await r.until(r.at('then') + 0.1); await r.click('.about .copy', { s: 0.6 });
  },
  // The word is drawn once more, level this time.
  async end(r) {
    await r.page.evaluate(([line, net]) => {
      const css = document.createElement('style'); css.textContent = '.title, .lede, .hint, .head { visibility: hidden } .film { position: fixed; z-index: 9; font-weight: 500; letter-spacing: -.03em; line-height: 1.08 }'; document.head.append(css);
      const put = (html, style, at) => { const e = document.createElement('div'); e.className = 'film'; e.style.cssText = style; e.innerHTML = html; document.body.append(e); e.animate([{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], { duration: 450, delay: at * 1000, fill: 'both', easing: 'cubic-bezier(.2,.7,.2,1)' }); };
      put('Before the code changes,<br>check that the money<br>still adds up.', 'left:64px;top:56px;font-size:46px', line); put('breakeven-subnet.pages.dev<br><span style="font-size:20px;font-weight:400;letter-spacing:0;color:var(--dim)">Subnet 809 on Bittensor’s test network</span>', 'right:64px;bottom:52px;font-size:34px;line-height:1.35', net);
    }, [r.at('before'), r.at('money') + 0.6]); r.sound('key', 0.15); r.sound('stamp', 1.15);
  },
};
const ON_SITE = { dave: {}, tryit: {}, compare: {}, live: { at: [820, 500] }, end: { bands: false, warm: 0 } }, want = args.filter(a => !a.startsWith('--'));
for (const n of want.length ? want : Object.keys(CLIPS)) {
  const card = CLIPS[n].card, where = ON_SITE[n] ? { url: PAGE, warm: 2, bands: true, view: [1400, 788], at: [1080, 700], ...ON_SITE[n] } : { url: `http://film.local/stage.html?s=${card ? 'card&n=' + CLIPS[n].ch : n}`, warm: 0.4 };
  await record(n, { draft, pointer: n !== 'end' && !card, ...where }, card ? async r => { await r.go({}); r.sound('key', 0.2); r.sound('stamp', 0.85); } : SCENES[n]);
}
await done();
