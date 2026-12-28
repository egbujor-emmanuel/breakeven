/** Runs first inside every player, before anything a stranger wrote is read. Node's own locks (`--permission`) close files and programs,
 *  but not these: with them a player could switch on the debugger of the validator, or signal it, and reach the key it holds in memory. */
import { syncBuiltinESMExports } from 'node:module'
const REACH = ['_debugProcess', '_debugEnd', '_kill', 'kill', 'abort', 'binding', '_linkedBinding', 'dlopen'] as const
for (const name of REACH) {
  const shut = {
    value: () => {
      throw new Error(`a player may not use process.${name}`)
    },
    writable: false,
    configurable: false,
  }
  for (let at = process as object | null; at && at !== Object.prototype; at = Object.getPrototypeOf(at))
    if (at === process || Object.hasOwn(at, name)) Object.defineProperty(at, name, shut)
}
syncBuiltinESMExports()
