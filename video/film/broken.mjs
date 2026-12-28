// Makes the report a keyholder would see if a release carried a mistake: the real 603 against our copy of it with the page's own opening mistake hidden inside.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { plant } from '../../engine/src/wasm.ts';
import { moneySites } from '../../engine/src/planted.ts';
const wasm = new Uint8Array(readFileSync('../../runtimes/v603.wasm')), id = Number(process.argv[2]), site = moneySites(wasm)[id];
console.log(site); writeFileSync('data/our-copy.wasm', plant(wasm, site));
const run = spawnSync('node', ['subnet/src/compare.ts', 'runtimes/v603.wasm', 'video/film/data/our-copy.wasm'], { cwd: '../..', encoding: 'utf8', maxBuffer: 1 << 26 }), out = run.stdout;
if (run.status !== 2) throw new Error(`expected "ask first" (exit 2), got ${run.status}: ${run.stderr}`);
writeFileSync('data/ask-first.txt', out); console.log(out.slice(0, 1800));
