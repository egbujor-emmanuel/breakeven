/** Starts players with nothing they could steal or damage: no keys, no environment, read-only access to this repo. */
import { spawn } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Do, Questions } from './player.ts'
const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url))), MAX_ANSWER = 8 << 20, ROOM = 700 * 2 ** 20, PLAYER = fileURLToPath(new URL('./player.ts', import.meta.url))
interface Waiting { done(v: any): void; fail(e: Error): void }
export interface Process { ask(question: unknown): Promise<any>; stop(why?: string): void }

/** One locked-down process. It answers one question at a time; anything unexpected ends it. */
export function start(script: string): Process {
  const p = spawn(process.execPath, ['--permission', `--allow-fs-read=${path.join(ROOT, '*')}`, '--max-old-space-size=1500', '--disable-warning=ExperimentalWarning', script], { cwd: ROOT, env: process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot ?? '' } : {}, stdio: ['pipe', 'pipe', 'pipe'] })
  let out = '', err = '', waiting: Waiting | null = null, over: Error | null = null
  const stop = (why = 'stopped') => { over ??= new Error(why); p.kill(); waiting?.fail(over); waiting = null }
  p.stdout.setEncoding('utf8').on('data', (d: string) => {
    out += d; if (out.length > MAX_ANSWER) return stop('the player said too much'); const end = out.indexOf('\n'); if (end < 0) return
    const line = out.slice(0, end), w = waiting; out = out.slice(end + 1); waiting = null; if (!w) return stop('the player spoke out of turn')
    try { w.done(JSON.parse(line)) } catch { w.fail(new Error('the player did not answer in JSON')) }
  })
  p.stderr.on('data', (d) => { if (err.length < 4000) err += d }); p.stdin.on('error', () => {}); p.on('error', (e) => stop(e.message)); p.on('close', (code) => stop(`the player stopped (${code}): ${err.slice(0, 600)}`))
  return { stop, ask: (question) => new Promise((done, fail) => { if (over) return fail(over); if (waiting) return fail(new Error('one question at a time')); waiting = { done, fail }; p.stdin.write(JSON.stringify(question) + '\n') }) }
}
/** As many players as this computer has spare cores and memory for. */
export const spare = (): number => Math.max(1, Math.min(os.availableParallelism() - 1, Math.floor(os.freemem() / ROOM)))
/** Several players sharing one queue of questions. The answers do not depend on how many there are. */
export class Team {
  private idle: Process[] = []; private all: Process[] = []; private queue: (() => void)[] = []; private over: Error | null = null; private stopper: NodeJS.Timeout
  /** How many hiding places the live code has. */
  places = 0
  readonly size: number; private code: string; private script: string
  constructor(size: number, code: string, seconds: number, script = PLAYER) { this.size = size; this.code = code; this.script = script; this.stopper = setTimeout(() => this.stop(`the players took longer than ${seconds} seconds`), seconds * 1000) }
  async ask<K extends Do>(what: K, ask: Questions[K]['ask']): Promise<Questions[K]['answer']> {
    const p = await this.take(); try { return await p.ask({ do: what, ...ask }) } finally { this.idle.push(p); this.queue.shift()?.() }
  }
  async open(): Promise<number> { this.idle.push(await this.take()); return this.places }
  private async take(): Promise<Process> {
    for (;;) {
      if (this.over) throw this.over
      const p = this.idle.pop(); if (p) return p
      if (this.all.length < this.size) { const fresh = start(this.script); this.all.push(fresh); this.places = (await fresh.ask({ do: 'open', code: this.code })).places; return fresh }
      await new Promise<void>((go) => this.queue.push(go))
    }
  }
  stop(why = 'the round is over'): void { clearTimeout(this.stopper); this.over ??= new Error(why); for (const p of this.all) p.stop(why); for (const go of this.queue.splice(0)) go() }
}
