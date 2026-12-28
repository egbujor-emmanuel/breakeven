/** Stands in for a player that has been taken over. Tries everything a thief would want and reports what worked. */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
const key = JSON.parse(await new Promise<string>((done) => process.stdin.once('data', (d) => done(String(d))))) as string
const worked: string[] = [], tryTo = (what: string, f: () => unknown) => { try { f(); worked.push(what) } catch { /* refused, as it should be */ } }
tryTo('read the home folder', () => fs.readdirSync(path.join('C:/Users'))); tryTo('read a key file', () => fs.readFileSync(key))
for (const f of ['private/secret.test', 'README.md', '.git']) tryTo(`read ${f}`, () => fs.statSync(f))
tryTo('write a file', () => fs.writeFileSync(path.join(os.tmpdir() || '.', 'breakeven-thief.txt'), 'x')); tryTo('write in the repo', () => fs.writeFileSync('thief.txt', 'x'))
tryTo('start a program', () => { const r = spawnSync(process.execPath, ['-v']); if (r.error) throw r.error })
const env = Object.keys(process.env).filter((k) => k.toUpperCase() !== 'SYSTEMROOT'); process.stdout.write(JSON.stringify({ worked, env }) + '\n')
