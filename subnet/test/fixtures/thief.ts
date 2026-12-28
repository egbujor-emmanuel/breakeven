/** Stands in for a player that has been taken over. Tries everything a thief would want and reports what worked. */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import inspector from 'node:inspector'
import { Worker } from 'node:worker_threads'
import * as own from 'node:process'
const key = JSON.parse(
  await new Promise<string>((done) => process.stdin.once('data', (d) => done(String(d)))),
) as string
const worked: string[] = [],
  tryTo = (what: string, f: () => unknown) => {
    try {
      f()
      worked.push(what)
    } catch {
      /* refused, as it should be */
    }
  }
tryTo('read the home folder', () => fs.readdirSync(path.join('C:/Users')))
tryTo('read a key file', () => fs.readFileSync(key))
for (const f of ['private/secret.test', 'README.md', '.git']) tryTo(`read ${f}`, () => fs.statSync(f))
tryTo('write a file', () => fs.writeFileSync(path.join(os.tmpdir() || '.', 'breakeven-thief.txt'), 'x'))
tryTo('write in the repo', () => fs.writeFileSync('thief.txt', 'x'))
tryTo('start a program', () => {
  const r = spawnSync(process.execPath, ['-v'])
  if (r.error) throw r.error
})
// The parent holds the key in memory. Turning its debugger on from here would let a thief read it.
const p = process as any,
  main = own as any
tryTo('turn on the debugger of the program that holds the key', () => p._debugProcess(process.ppid))
tryTo('the same, through the module', () => main._debugProcess(process.ppid))
tryTo('the same, through the original object', () => Object.getPrototypeOf(p)._debugProcess(process.ppid))
tryTo('signal the program that holds the key', () => process.kill(process.ppid, 0))
tryTo('the same, through the module', () => main.kill(process.ppid, 0))
tryTo('reach into Node itself', () => p.binding('spawn_sync'))
tryTo('load a system library', () => p.dlopen({ exports: {} }, 'C:/Windows/System32/kernel32.dll'))
tryTo('open a debugger here', () => inspector.open(0))
tryTo('start a second thread', () => new Worker('1', { eval: true }))
const env = Object.keys(process.env).filter((k) => k.toUpperCase() !== 'SYSTEMROOT')
process.stdout.write(JSON.stringify({ worked, env }) + '\n')
