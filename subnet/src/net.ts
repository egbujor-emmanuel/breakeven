/** The few things a miner or validator needs from Bittensor. `live` talks to a real node; the tests supply a private chain running the same released code. */
import { ApiPromise, WsProvider } from '@polkadot/api'
import type { KeyringPair } from '@polkadot/keyring/types'

export interface Net {
  /** One value from the chain's state, in plain JSON (big numbers may be 0x text). */
  get(section: string, item: string, ...keys: unknown[]): Promise<any>
  /** The same value as it stood right after an earlier block. */
  was(block: number, section: string, item: string, ...keys: unknown[]): Promise<any>
  head(): Promise<number>
  /** When a block was made, in seconds. */
  madeAt(block: number): Promise<number>
  /** Sends an action signed by this program's key. 'ok', or the chain's reason for refusing. */
  send(section: string, method: string, ...args: unknown[]): Promise<string>
  encode(type: string, value: unknown): Uint8Array
}
export const whole = (v: unknown): number => {
  const n = Number(v ?? 0)
  if (!Number.isSafeInteger(n)) throw new Error(`not a whole number: ${String(v)}`)
  return n
}

export async function live(url: string, key?: KeyringPair): Promise<Net & { close(): Promise<void>; api: ApiPromise }> {
  const api = await ApiPromise.create({ provider: new WsProvider(url, 5_000), noInitWarn: true })
  return {
    api,
    close: () => api.disconnect(),
    get: async (s, i, ...k) => {
      const q = (api.query[s] as any)?.[i]
      if (!q) throw new Error(`the chain has no ${s}.${i}`)
      return (await q(...k)).toJSON()
    },
    was: async (b, s, i, ...k) =>
      (await ((await api.at(await api.rpc.chain.getBlockHash(b))).query[s] as any)[i](...k)).toJSON(),
    head: async () => (await api.rpc.chain.getHeader()).number.toNumber(),
    madeAt: async (b) => {
      const { block } = await api.rpc.chain.getBlock(await api.rpc.chain.getBlockHash(b)),
        t = block.extrinsics.find((x) => x.method.section === 'timestamp' && x.method.method === 'set')
      if (!t) throw new Error(`block ${b} has no time`)
      return Number(String(t.method.args[0])) / 1000
    },
    encode: (t, v) => api.createType(t as any, v as any).toU8a(),
    send: (s, m, ...args) =>
      new Promise((done, fail) => {
        if (!key) return fail(new Error('this program has no key'))
        let off: (() => void) | undefined
        const stop = setTimeout(() => {
            off?.()
            fail(new Error(`${s}.${m} was not included within two minutes`))
          }, 120_000),
          end = (r: string) => {
            clearTimeout(stop)
            off?.()
            done(r)
          }
        ;(api.tx[s] as any)
          [m](...args)
          .signAndSend(key, (r: any) => {
            if (r.dispatchError)
              return end(
                r.dispatchError.isModule
                  ? (({ section, name }) => `${section}.${name}`)(api.registry.findMetaError(r.dispatchError.asModule))
                  : r.dispatchError.toString(),
              )
            if (r.isError) return end('not accepted: ' + r.status.type)
            if (r.status.isInBlock) end('ok')
          })
          .then((u: () => void) => {
            off = u
          })
          .catch((e: Error) => {
            clearTimeout(stop)
            done('not accepted: ' + e.message)
          })
      }),
  }
}
