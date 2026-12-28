/** Starts the player with nothing it could steal or damage: no keys, no environment, read-only access to this repo. */
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Answer, Job } from './player.ts'
const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url))), MAX_ANSWER = 8 << 20
export function sandboxed(script: string, input: string, seconds: number): Promise<string> {
  return new Promise((done, fail) => {
    const p = spawn(process.execPath, ['--permission', `--allow-fs-read=${path.join(ROOT, '*')}`, '--max-old-space-size=1500', '--disable-warning=ExperimentalWarning', script], { cwd: ROOT, env: process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot ?? '' } : {}, stdio: ['pipe', 'pipe', 'pipe'] })
    let out = '', err = '', over = false; const stop = setTimeout(() => { over = true; p.kill() }, seconds * 1000)
    p.stdout.on('data', (d) => { out += d; if (out.length > MAX_ANSWER) p.kill() }); p.stderr.on('data', (d) => { if (err.length < 4000) err += d })
    p.stdin.on('error', () => {}); p.on('error', fail)
    p.on('close', (code) => { clearTimeout(stop); if (code === 0) done(out); else fail(new Error(over ? `the player took longer than ${seconds} seconds` : `the player stopped (${code}): ${err.slice(0, 600)}`)) })
    p.stdin.end(input)
  })
}
export const playRound = async (job: Job, seconds: number): Promise<Answer> => JSON.parse(await sandboxed(fileURLToPath(new URL('./player.ts', import.meta.url)), JSON.stringify(job), seconds)) as Answer
