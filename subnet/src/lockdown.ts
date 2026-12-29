/** Runs first inside every player, before anything a stranger wrote is read. Node's own locks (`--permission`) close files and programs,
 *  but Node 24 leaves these open: with them a player could switch on the debugger of the validator, or signal it, and reach the key it holds in memory,
 *  or send what it read to somebody over the network. A player needs none of them. */
import dgram from 'node:dgram'
import dns from 'node:dns'
import inspector from 'node:inspector'
import { syncBuiltinESMExports } from 'node:module'
import net from 'node:net'
import os from 'node:os'
import trace from 'node:trace_events'
import v8 from 'node:v8'

function shut(at: object, name: string): void {
  Object.defineProperty(at, name, {
    value: () => {
      throw new Error(`a player may not use ${name}`)
    },
    writable: false,
    configurable: false,
  })
}
const REACH = ['_debugProcess', '_debugEnd', '_kill', 'kill', 'abort', 'binding', '_linkedBinding', 'dlopen'] as const
Object.defineProperty(process, 'report', { value: undefined, writable: false, configurable: false })
for (const name of REACH)
  for (let at = process as object | null; at && at !== Object.prototype; at = Object.getPrototypeOf(at))
    if (at === process || Object.hasOwn(at, name)) shut(at, name)

// Every way out over the network goes through one of these: http, https, http2, tls, fetch and web sockets all connect through net.
for (const [at, names] of [
  [net.Socket.prototype, ['connect']],
  [net.Server.prototype, ['listen']],
  [net, ['_createServerHandle']],
  [dgram, ['createSocket', 'Socket', '_createSocketHandle']],
  [os, ['setPriority', 'userInfo']],
  [inspector, ['open', 'Session']],
  // These have Node itself write a file, past its own lock.
  [trace, ['createTracing']],
  [v8, ['setFlagsFromString', 'writeHeapSnapshot', 'setHeapSnapshotNearHeapLimit', 'startCpuProfile']],
] as const)
  for (const name of names) shut(at, name)
for (const at of [dns, dns.promises])
  for (const [name, f] of Object.entries(at)) if (typeof f === 'function') shut(at, name)
// The pipes a player talks through can open others. Node opens all three before the door shuts.
const ready = [process.stdout, process.stderr],
  pipe = (process.stdin as unknown as { _handle?: object })._handle
if (pipe && ready.length) for (const name of ['bind', 'listen', 'connect', 'open']) shut(Object.getPrototypeOf(pipe), name)
syncBuiltinESMExports()
