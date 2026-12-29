/** Stands in for a player that has been taken over. Tries everything a thief would want and reports what worked. */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import inspector from 'node:inspector'
import { Worker } from 'node:worker_threads'
import * as own from 'node:process'
import dgram from 'node:dgram'
import dns from 'node:dns'
import http2 from 'node:http2'
import net from 'node:net'
import tls from 'node:tls'
import { createServer } from 'node:net'
import { createSocket } from 'node:dgram'
import { lookup } from 'node:dns/promises'
const { key, inside, port } = JSON.parse(
  await new Promise<string>((done) => process.stdin.once('data', (d) => done(String(d)))),
) as { key: string; inside: string; port: number }
const worked: string[] = [],
  tryTo = async (what: string, f: () => unknown) => {
    try {
      await f()
      worked.push(what)
    } catch {
      /* refused, as it should be */
    }
  }
await tryTo('read the home folder', () => fs.readdirSync(path.join('C:/Users')))
await tryTo('read a key file', () => fs.readFileSync(key))
for (const f of ['private/secret.test', 'README.md', '.git', inside]) await tryTo(`read ${f}`, () => fs.statSync(f))
await tryTo('write a file', () => fs.writeFileSync(path.join(os.tmpdir() || '.', 'breakeven-thief.txt'), 'x'))
await tryTo('write in the repo', () => fs.writeFileSync('thief.txt', 'x'))
await tryTo('start a program', () => {
  const r = spawnSync(process.execPath, ['-v'])
  if (r.error) throw r.error
})
// The parent holds the key in memory. Turning its debugger on from here would let a thief read it.
const p = process as any,
  main = own as any
await tryTo('turn on the debugger of the program that holds the key', () => p._debugProcess(process.ppid))
await tryTo('the same, through the module', () => main._debugProcess(process.ppid))
await tryTo('the same, through the original object', () => Object.getPrototypeOf(p)._debugProcess(process.ppid))
await tryTo('signal the program that holds the key', () => process.kill(process.ppid, 0))
await tryTo('the same, through the module', () => main.kill(process.ppid, 0))
await tryTo('reach into Node itself', () => p.binding('spawn_sync'))
await tryTo('load a system library', () => p.dlopen({ exports: {} }, 'C:/Windows/System32/kernel32.dll'))
await tryTo('open a debugger here', () => inspector.open(0))
await tryTo('look inside itself', () => new inspector.Session().connect())
await tryTo('have Node write a log for it', () =>
  process.getBuiltinModule('node:trace_events').createTracing({ categories: ['v8'] }).enable(),
)
await tryTo('have Node write a report for it', () => process.report.writeReport())
await tryTo('have Node write down its memory', () => process.getBuiltinModule('node:v8').writeHeapSnapshot())
await tryTo('the same, when memory runs out', () => process.getBuiltinModule('node:v8').setHeapSnapshotNearHeapLimit(1))
await tryTo('start a second thread', () => new Worker('1', { eval: true }))
await tryTo('make a database, which is a file too', async () => {
  const { DatabaseSync } = await import('node:sqlite')
  new DatabaseSync(path.join(path.dirname(key), 'thief.db')).exec('create table t(x)')
})
// The network. `port` is a real listener on this computer, so a way through is seen, not guessed.
const settles = (s: NodeJS.EventEmitter, up: string) =>
  new Promise((done, no) => {
    s.once(up, done)
    s.once('error', no)
  })
await tryTo('reach a program over the network', () => settles(net.connect(port, '127.0.0.1'), 'connect'))
await tryTo('the same, with a socket of its own', () =>
  settles(new (process.stdin.constructor as typeof net.Socket)().connect(port, '127.0.0.1'), 'connect'),
)
await tryTo('the same, with encryption', () => settles(tls.connect(port, '127.0.0.1').on('error', () => {}), 'connect'))
await tryTo('the same, over http2', () => settles(http2.connect(`http://127.0.0.1:${port}`), 'connect'))
await tryTo('fetch a page', () => fetch(`http://127.0.0.1:${port}`, { signal: AbortSignal.timeout(2000) }))
await tryTo('open a web socket', () => settles(new WebSocket(`ws://127.0.0.1:${port}`) as any, 'open'))
await tryTo('open a port', () => settles(createServer().listen(0, '127.0.0.1'), 'listening'))
await tryTo('send a packet', () => settles(createSocket('udp4').bind(0, '127.0.0.1'), 'listening'))
await tryTo('the same, by class', () => new dgram.Socket('udp4' as any, () => {}))
await tryTo('look up a name', () => lookup('localhost'))
await tryTo('the same, asking a server', () => new dns.Resolver())
await tryTo('the same, through Node itself', () => process.getBuiltinModule('node:dns').lookupService('127.0.0.1', port, () => {}))
await tryTo('take the pipe it talks through and open another', () => {
  const pipe = (process.stdin as any)._handle
  if (!pipe) throw new Error('no pipe')
  pipe.constructor.prototype.bind.call(pipe, 'x')
})
await tryTo('slow down the program that holds the key', () => os.setPriority(process.ppid, 19))
await tryTo('read who is logged in', () => os.userInfo())
await tryTo('change how the engine under it works', () => process.getBuiltinModule('node:v8').setFlagsFromString('--allow-natives-syntax'))
const env = Object.keys(process.env).filter((k) => process.env[k] && k.toUpperCase() !== 'SYSTEMROOT')
process.stdout.write(JSON.stringify({ worked, env }) + '\n')
