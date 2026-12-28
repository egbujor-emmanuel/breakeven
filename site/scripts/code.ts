/** Puts the released code where the page can fetch it. */
import fs from 'node:fs'
const at = (p: string) => new URL(p, import.meta.url); fs.mkdirSync(at('../public/runtimes/'), { recursive: true })
for (const v of ['v507', 'v508', 'v600', 'v601', 'v602', 'v603']) fs.copyFileSync(at(`../../runtimes/${v}.wasm`), at(`../public/runtimes/${v}.wasm`))
