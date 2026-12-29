// node facts.mjs [round]: gathers what the stage shows, from saved real output only. Nothing here is typed by hand.
import { readFileSync as read, writeFileSync, readdirSync } from 'node:fs';
import { sayStep } from '../../engine/src/words.ts';
const ROOT = '../..', LIVE = '../../../breakeven', txt = f => read(`${f.startsWith('data/') ? LIVE : ROOT}/${f}`, 'utf8'), round = Number(process.argv[2]);
const waits = [...txt('evidence/releases/signing-window.txt').matchAll(/^(v\d+) .* blocks (\d+) hours/gm)].filter(m => m[1] !== 'v500').map(m => ({ tag: m[1], minutes: Math.round((m[2] * 12) / 60) })).sort((a, b) => a.minutes - b.minutes);
const rec = JSON.parse(txt(`data/809/records/${round}.json`)), locked = JSON.parse(read('data/locked.json', 'utf8'));
const log = readdirSync(`${LIVE}/data/logs`).filter(f => /^miner.*\.log$/.test(f)).sort().flatMap(f => txt(`data/logs/${f}`).split(/\r?\n/));
// The miner with the most lists shows how an entry is made.
const me = rec.entries.reduce((m, e) => (e.lists.length > m.lists.length ? e : m)), mine = locked.out.find(o => o.uid === me.uid), short = me.hotkey.slice(0, 6), end = log.findLastIndex((l, i) => i && l.includes(`${short} round ${round}: ok`) && log[i - 1].includes(`${short} tried`));
if (end < 0) throw new Error(`no saved lines of ${short} for round ${round}`);
const contest = txt('evidence/contest-2/result.txt'), won = n => Number(new RegExp(`^${n}\\s+caught (\\d+)`, 'm').exec(contest)[1]);
const plain = l => l.map(s => sayStep(s)), shown = new Set(), rows = l => l.reduce((n, s) => n + Math.ceil(s.length / 25), 0),
  // What of a list fits a miner's card, in plain words: all of it, or a few steps in a row and how many more there are.
  plainly = l => l.every((s, i) => !/[({]|: /.test(s) && !(i && s.startsWith('wait') && l[i - 1].startsWith('wait'))),
  card = l => { if (l.length <= 4 && rows(l) <= 8 && plainly(l)) return l; for (let k = 3; k > 1; k--) for (let i = 0; i + k <= l.length; i++) { const some = l.slice(i, i + k); if (rows(some) <= 7 && plainly(some)) return [...some, `and ${l.length - k} more steps`]; } },
  // One list per miner, whole if possible, and not one already shown for another miner.
  pick = e => { const all = e.lists.filter(l => l.length > 1).map(l => card(plain(l))).filter(Boolean).sort((a, b) => / more steps$/.test(a.at(-1)) - / more steps$/.test(b.at(-1)) || b.length - a.length), l = all.find(x => !shown.has(x.join())) ?? all[0]; shown.add(l.join()); return l; };
const hex = mine.value.info.fields[0].timelockEncrypted;
const out = {
  releases: JSON.parse(read('data/releases.json', 'utf8')), waits, report: txt('evidence/releases/v507-v508.txt').trimEnd().split('\n'),
  miner: log.slice(end - 1, end + 1), entry: { block: locked.block, uid: me.uid, hex: hex.encrypted, opens: hex.revealRound },
  round: { n: round, number: rec.drand.round, randomness: rec.drand.randomness, hidden: rec.paid.length + rec.missed.length + rec.already.length, quota: rec.quota ?? 8, paid: rec.paid.map(p => ({ miner: p.miner, bug: p.bug })), entries: rec.entries.map(e => ({ uid: e.uid, lists: e.lists.length, words: pick(e), hex: locked.out.find(o => o.uid === e.uid).value.info.fields[0].timelockEncrypted.encrypted.slice(2, 322) })) },
  attacks: read('data/attacks.txt', 'utf8').split('\n').filter(l => l.startsWith('✔')), contest: { of: Number(/^(\d+) hidden/.exec(contest)[1]), one: won('one'), crowd: won('crowd') },
};
const corpus = JSON.parse(txt('corpus/lists.json')), words = n => plain(corpus.find(x => x.name === n).list), report = s => s.trimEnd().split(/\r?\n/);
const ok = out.report, ask = report(read('data/ask-first.txt', 'utf8')), from = (r, a, b) => r.slice(r.findIndex(l => l.startsWith(a)), b ? r.findIndex(l => l.startsWith(b)) : undefined).filter(Boolean);
out.lists = ['lending 1', 'staking 3', 'staking 1'].map(words);
out.ok = [ok[1], ...from(ok, 'Do the books', 'Whose money')]; out.ask = [ask[1], ...from(ask, 'Do the books', 'Whose money')];
const w = JSON.parse(read('data/wallet.json', 'utf8')), coins = raw => (Number(BigInt(raw) / 10n ** 7n) / 100).toFixed(2);
out.wallet = { block: w.block, miners: w.miners.filter(m => m.raw !== '0').map(m => ({ uid: m.uid, coins: coins(m.raw) })) };
out.mine = out.round.entries.find(e => e.uid === me.uid).words;
writeFileSync('data/stage.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify({ ...out, report: out.report.length, releases: out.releases.length, entry: { ...out.entry, hex: out.entry.hex.length } }, null, 1).slice(0, 3800));
