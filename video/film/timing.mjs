// When each word is spoken and each caption shows, in seconds from the start of its clip.
import { readFileSync } from 'node:fs';
const HERE = import.meta.dirname.replaceAll('\\', '/');
export const FPS = 30, LEAD = 0.35, TAIL = 0.5, GAP = 0.5;
const SWAP = /\{([^=}]+)=([^}]+)\}/g;
/** Every line: the words for the voice, and its captions with how many spoken words each covers. */
export const SCRIPT = Object.fromEntries(readFileSync(`${HERE}/script.txt`, 'utf8').split(/\r?\n/).filter((l) => /^\w+: /.test(l)).map((l) => {
  const [id, text] = [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 2)], parts = text.split('|');
  return [id, { spoken: parts.map((p) => p.replace(SWAP, '$2')).join(' '), captions: parts.map((p) => ({ text: p.replace(SWAP, '$1'), words: p.replace(SWAP, '$2').trim().split(/\s+/).length })) }];
}));
const said = (id) => JSON.parse(readFileSync(`${HERE}/voice/${id}.json`, 'utf8')).words;
export const CHAPTERS = ['The problem', 'How we solve it', 'For the keyholder', 'For the miner', 'Try it'];
/** Clips in the order they are shown. `extra` is silence at the end, for something still moving. `gap` is extra room between two lines. */
export const CLIPS = {
  dave: { ch: 0, lines: ['p1', 'p2'], gap: 0.5 },
  people: { ch: 0, lines: ['p3'], extra: 0.4 },
  card1: { ch: 1, card: true },
  write: { ch: 1, lines: ['h1'], extra: 0.2 },
  twice: { ch: 1, lines: ['h2'], extra: 0.4 },
  compare: { ch: 1, lines: ['h3'], extra: 0.6 },
  card2: { ch: 2, card: true },
  read: { ch: 2, lines: ['k1', 'k2'], gap: 0.3, extra: 0.4 },
  decide: { ch: 2, lines: ['k3'], extra: 0.6 },
  card3: { ch: 3, card: true },
  lock: { ch: 3, lines: ['m1'], extra: 0.4 },
  open: { ch: 3, lines: ['m2'], extra: 0.2 },
  paid: { ch: 3, lines: ['m3'], extra: 0.4 },
  live: { ch: 3, lines: ['m4'], extra: 0.3 },
  wallet: { ch: 3, lines: ['m6'], extra: 0.5 },
  contest: { ch: 3, lines: ['m5'], extra: 0.7 },
  card4: { ch: 4, card: true },
  tryit: { ch: 4, lines: ['t1'], extra: 1 },
  end: { ch: 4, lines: ['t2'], extra: 1.8, quiet: true },
};
const CARD = 1.7;
export const plain = (w) => w.toLowerCase().replace(/[^a-z'-]/g, '');
export function layout(name) {
  const { lines = [], extra = 0, gap = 0, card } = CLIPS[name], cues = {}, starts = {}, captions = [];
  if (card) return { cues, starts, captions, total: CARD };
  let t = LEAD;
  for (const id of lines) {
    const words = said(id); starts[id] = t; cues[id] = words.map(({ w, s, e }) => ({ w, s: s + t, e: e + t }));
    let k = 0; const caps = SCRIPT[id].captions.map(({ text, words: n }) => { const c = { text, from: cues[id][k].s - 0.06, to: cues[id][k + n - 1].e + 0.3 }; k += n; return c; });
    if (k !== words.length) throw new Error(`${id}: captions cover ${k} words, the voice has ${words.length}`);
    caps.forEach((c, i) => { if (caps[i + 1]) c.to = Math.min(c.to, caps[i + 1].from); }); captions.push(...caps);
    t += words.at(-1).e + (id === lines.at(-1) ? TAIL : GAP + gap);
  }
  return { cues, starts, captions, total: Math.round((t + extra) * FPS) / FPS };
}
if (process.argv[1]?.endsWith('timing.mjs')) { let s = 0; for (const k in CLIPS) { let l; try { l = layout(k); } catch (e) { console.log(k.padEnd(9), e.message.slice(0, 80)); continue; } console.log(k.padEnd(9), s.toFixed(1).padStart(6), l.total.toFixed(2), l.captions.map((c) => c.text).join(' | ')); s += l.total; } console.log('total', s.toFixed(1)); }
