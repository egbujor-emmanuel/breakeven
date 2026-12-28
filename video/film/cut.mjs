// node cut.mjs: joins the scenes, then lays every sentence, click and key on the frame it belongs to. No music.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const ORDER = ['hook', 'releases', 'answer', 'compare', 'tryit', 'lock', 'open', 'attacks', 'live', 'contest', 'end'], RATE = 48000, NAME = 'out/breakeven.mp4';
const run = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
const clips = ORDER.map(id => ({ id, ...JSON.parse(readFileSync(`clips/${id}.json`, 'utf8')) })), total = clips.reduce((n, c) => n + c.seconds, 0);
if (new Set(clips.map(c => c.draft)).size > 1) throw new Error('some scenes are rehearsals and some are not: ' + clips.map(c => `${c.id} ${c.draft}`)); const bad = clips.filter(c => c.errors.length); if (bad.length) throw new Error('page errors in ' + bad.map(c => c.id));
writeFileSync('out/list.txt', clips.map(c => `file '../clips/${c.id}.mp4'`).join('\n')); run('-f', 'concat', '-safe', '0', '-i', 'out/list.txt', '-c', 'copy', 'out/picture.mp4');
const tape = new Float32Array(Math.ceil((total + 1) * RATE)), cache = new Map();
const load = f => { if (!cache.has(f)) { const b = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', f, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); cache.set(f, new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))); } return cache.get(f); };
const lay = (x, at, gain) => { const o = Math.round(at * RATE), fade = Math.min(480, x.length / 2); for (let i = 0; i < x.length; i++) if (o + i >= 0 && o + i < tape.length) tape[o + i] += x[i] * gain * Math.min(1, (x.length - i) / fade); };
const level = x => { let s = 0, n = 0; for (const v of x) if (Math.abs(v) > 0.01) { s += v * v; n++; } return Math.sqrt(s / (n || 1)); };
const SFX = { click: ['click-a', 'click-b', 'click-c'], key: ['key'], pop: ['pop'], stamp: ['stamp'] }, VOL = { click: 0.45, key: 0.13, pop: 0.26, stamp: 0.42 }, SPOKEN = 0.13, speech = []; let start = 0;
for (const c of clips) {
  for (const v of c.voices) { const x = load(`voice/${v.line}.wav`); lay(x, start + v.at, SPOKEN / level(x)); speech.push([v.line, start + v.at, start + v.at + v.to]); }
  c.sounds.forEach((s, i) => { const f = SFX[s.sound]; lay(load(`sfx/${f[i % f.length]}.mp3`), start + s.at + 1 / 60, VOL[s.sound]); }); start += c.seconds;
}
writeFileSync('out/mix.f32', Buffer.from(tape.buffer, 0, Math.round(total * RATE) * 4));
run('-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', 'out/mix.f32', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000', '-ac', '2', 'out/sound.wav');
run('-i', 'out/picture.mp4', '-i', 'out/sound.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', NAME);
speech.sort((a, b) => a[1] - b[1]); const lines = Object.entries(JSON.parse(readFileSync('lines.json', 'utf8'))).flatMap(([s, p]) => p.map((_, i) => `${s}-${i}`)), said = speech.map(s => s[0]);
if (said.join() !== lines.join()) console.log('SENTENCES MISSING OR OUT OF ORDER', lines.filter(l => !said.includes(l)));
speech.forEach((s, i) => { const n = speech[i + 1]; if (n && n[1] < s[2] - 0.03) console.log('two sentences at once', s, n); const g = (n?.[1] ?? total) - s[2]; if (g > 2) console.log(`quiet for ${g.toFixed(1)} s after ${s[0]}`); });
console.log(`${total.toFixed(1)} s, ${speech.length} sentences`, clips.map(c => `${c.id} ${c.seconds.toFixed(1)}`).join(', '));
