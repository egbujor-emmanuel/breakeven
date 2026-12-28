import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Runtime } from '../src/runtime.ts'
import { Spec } from '../src/chain.ts'
export const wasm = (v: string): Uint8Array =>
  new Uint8Array(fs.readFileSync(fileURLToPath(new URL(`../../runtimes/${v}.wasm`, import.meta.url))))
export const spec = (v: string): Promise<Spec> => Spec.load(Runtime.limited(wasm(v)))
