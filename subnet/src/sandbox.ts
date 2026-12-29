/** Starts players with nothing they could steal or damage: no keys, no environment, no network, read-only access to the code they run. */
import { spawn } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { List } from '../../engine/src/list.ts'
import type { Do, Look, Questions } from './player.ts'
import { keptReach } from './reach.ts'
const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url))),
  MAX_ANSWER = 8 << 20,
  ROOM = 700 * 2 ** 20,
  PLAYER = fileURLToPath(new URL('./player.ts', import.meta.url)),
  LOCKDOWN = new URL('./lockdown.ts', import.meta.url).href
/** What a player needs to read: the code it runs and the releases. The rest of the folder stays shut, above all `private`, where lists that break the real chain are kept. */
const READS = ['engine/src', 'subnet/src', 'node_modules', 'engine/node_modules', 'subnet/node_modules', 'runtimes']
  .map((d) => path.join(ROOT, d, '*'))
  .concat(['.', 'engine', 'subnet'].map((d) => path.join(ROOT, d, 'package.json')))
/** Windows gives these to every program that is started without them, so they are handed over empty. */
const BLANK = 'HOMEDRIVE HOMEPATH LOGONSERVER PATH SYSTEMDRIVE TEMP USERDOMAIN USERNAME USERPROFILE WINDIR'.split(' '),
  ENV =
    process.platform === 'win32'
      ? { SystemRoot: process.env.SystemRoot ?? '', ...Object.fromEntries(BLANK.map((k) => [k, ''])) }
      : {}
interface Waiting {
  done(v: any): void
  fail(e: Error): void
}
export interface Process {
  ask(question: unknown): Promise<any>
  stop(why?: string): void
  readonly dead: boolean
}

/** One locked-down process. It answers one question at a time; anything unexpected ends it. */
export function start(script: string): Process {
  const p = spawn(
    process.execPath,
    [
      '--permission',
      ...[...READS, script].map((f) => `--allow-fs-read=${f}`),
      '--no-experimental-sqlite',
      '--max-old-space-size=1500',
      '--disable-warning=ExperimentalWarning',
      '--disable-sigusr1',
      '--import',
      LOCKDOWN,
      script,
    ],
    {
      cwd: ROOT,
      env: ENV,
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  )
  let out = '',
    err = '',
    waiting: Waiting | null = null,
    over: Error | null = null
  const stop = (why = 'stopped') => {
    over ??= new Error(why)
    p.kill()
    waiting?.fail(over)
    waiting = null
  }
  p.stdout.setEncoding('utf8').on('data', (d: string) => {
    out += d
    if (out.length > MAX_ANSWER) return stop('the player said too much')
    const end = out.indexOf('\n')
    if (end < 0) return
    const line = out.slice(0, end),
      w = waiting
    out = out.slice(end + 1)
    waiting = null
    if (!w) return stop('the player spoke out of turn')
    try {
      w.done(JSON.parse(line))
    } catch {
      w.fail(new Error('the player did not answer in JSON'))
    }
  })
  p.stderr.on('data', (d) => {
    if (err.length < 4000) err += d
  })
  p.stdin.on('error', () => {})
  p.on('error', (e) => stop(e.message))
  p.on('close', (code) => stop(`the player stopped (${code}): ${err.slice(0, 600)}`))
  return {
    stop,
    get dead() {
      return over !== null
    },
    ask: (question) =>
      new Promise((done, fail) => {
        if (over) return fail(over)
        if (waiting) return fail(new Error('one question at a time'))
        const line = JSON.stringify(question) + '\n'
        waiting = { done, fail }
        p.stdin.write(line)
      }),
  }
}
/** As many players as this computer has spare cores and memory for. */
export const spare = (): number => Math.max(1, Math.min(os.availableParallelism() - 1, Math.floor(os.freemem() / ROOM)))
/** Several players sharing one queue of questions. The answers do not depend on how many there are.
 *  A player that dies is replaced and the question is asked once more. If that one dies too, the question is to blame: `Fatal`. */
export class Fatal extends Error {}
/** What the last entries turned out to be. A round's entries are read twice, once to score them and once for the collection, and the second time the answer is known. */
const LOOKED = new Map<string, Look[]>(),
  KEPT_LOOKS = 1_000
export class Team {
  private idle: Process[] = []
  private all: Process[] = []
  private queue: (() => void)[] = []
  private over: Error | null = null
  private stopper: NodeJS.Timeout
  /** How many hiding places the live code has. */
  places = 0
  readonly size: number
  private code: string
  private script: string
  constructor(size: number, code: string, seconds: number, script = PLAYER) {
    this.size = size
    this.code = code
    this.script = script
    this.stopper = this.timer(seconds)
  }
  private timer(seconds: number): NodeJS.Timeout {
    return setTimeout(() => this.stop(`the players took longer than ${seconds} seconds`), seconds * 1000)
  }
  /** Starts the clock again, for a new piece of work. */
  again(seconds: number): void {
    clearTimeout(this.stopper)
    this.stopper = this.timer(seconds)
  }
  async ask<K extends Do>(what: K, ask: Questions[K]['ask']): Promise<Questions[K]['answer']> {
    try {
      JSON.stringify(ask)
    } catch (e: any) {
      throw new Fatal(`the question cannot be written down: ${e.message}`)
    } // one miner's odd entry must never end the round
    for (let again = true; ; again = false) {
      const p = await this.take()
      try {
        return await p.ask({ do: what, ...ask })
      } catch (e: any) {
        if (this.over) throw this.over
        if (!p.dead) throw e
        if (!again) throw new Fatal(e.message)
      } finally {
        if (p.dead) this.all.splice(this.all.indexOf(p), 1)
        else this.idle.push(p)
        this.queue.shift()?.()
      }
    }
  }
  /** Hands over what an entry turned out to be on this code, or remembers it. */
  looked(lists: readonly unknown[], looks?: Look[]): Look[] | undefined {
    if (this.script !== PLAYER) return undefined
    const key = `${this.code}\n${JSON.stringify(lists)}`
    if (looks) {
      LOOKED.set(key, looks)
      if (LOOKED.size > KEPT_LOOKS) LOOKED.delete(LOOKED.keys().next().value!)
    }
    return LOOKED.get(key)
  }
  /** Where each of these lists goes in the code. That never changes for the same code, so it is worked out once and kept. A list that stops the player goes nowhere. */
  async reach(lists: readonly List[]): Promise<number[][]> {
    const ask = (list: List) =>
      this.ask('felt', { list }).catch((x): null => {
        if (x instanceof Fatal) return null
        throw x
      })
    if (this.script !== PLAYER) return (await Promise.all(lists.map(ask))).map((f) => f ?? [])
    const kept = keptReach(this.code),
      texts = lists.map((l) => JSON.stringify(l)),
      all = await Promise.all(lists.map(async (l, i) => kept.get(texts[i]!) ?? ask(l)))
    // A player may have died of something on this computer, so that is not kept as an answer.
    kept.keep(new Map(texts.flatMap((t, i) => (all[i] ? [[t, all[i]]] : []))))
    return all.map((f) => f ?? [])
  }
  async open(): Promise<number> {
    this.idle.push(await this.take())
    return this.places
  }
  private async take(): Promise<Process> {
    for (;;) {
      if (this.over) throw this.over
      const p = this.idle.pop()
      if (p) return p
      if (this.all.length < this.size) {
        const fresh = start(this.script)
        this.all.push(fresh)
        this.places = (await fresh.ask({ do: 'open', code: this.code })).places
        return fresh
      }
      await new Promise<void>((go) => this.queue.push(go))
    }
  }
  stop(why = 'the round is over'): void {
    clearTimeout(this.stopper)
    this.over ??= new Error(why)
    for (const p of this.all) p.stop(why)
    for (const go of this.queue.splice(0)) go()
  }
}
/** One question to one fresh player. */
export async function alone<K extends Do>(
  code: string,
  seconds: number,
  what: K,
  ask: Questions[K]['ask'],
): Promise<Questions[K]['answer']> {
  const team = new Team(1, code, seconds)
  try {
    return await team.ask(what, ask)
  } finally {
    team.stop('done')
  }
}
