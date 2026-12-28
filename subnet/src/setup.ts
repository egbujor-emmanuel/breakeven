/** Opens the subnet and puts our keys on it. Every step first looks at the chain, so running it twice does nothing twice.
 *  node src/setup.ts            prints the plan, sends nothing
 *  node src/setup.ts --go       does it (test network) */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Keyring } from '@polkadot/keyring'
import { cryptoWaitReady, mnemonicGenerate } from '@polkadot/util-crypto'
import { live, whole, type Net } from './net.ts'

export interface Plan { owner: string; validator: string; miners: string[]; stake: bigint; most: bigint }
const S = 'subtensorModule'
export async function setup(net: Net, p: Plan, go: boolean, say: (s: string) => void, netuid: number | null): Promise<number | null> {
  const act = async (what: string, m: string, ...a: unknown[]) => { if (!go) return say(`would ${what}`); const r = await net.send(S, m, ...a); if (r !== 'ok') throw new Error(`${what}: ${r}`); say(`done: ${what}`) }
  const mine = async (n: number) => (await net.get(S, 'subnetOwner', n)) === p.owner && (await net.get(S, 'subnetOwnerHotkey', n)) === p.validator
  if (netuid === null) {
    const last = BigInt(await net.get(S, 'networkLastLockCost')); if (last > p.most) throw new Error(`the slot may cost more than allowed (${last} units)`)
    await act('open a subnet', 'registerNetwork', p.validator); if (!go) { say('would then switch it on, register the miners and stake to the validator'); return null }
    const total = whole(await net.get(S, 'totalNetworks')); for (let n = total + 2; n > 0 && netuid === null; n--) if (await mine(n)) netuid = n
    if (netuid === null) throw new Error('the subnet opened but was not found')
  } else if (!(await mine(netuid))) throw new Error(`subnet ${netuid} is not ours`)
  if (!(await net.get(S, 'firstEmissionBlockNumber', netuid))) await act(`switch on subnet ${netuid}`, 'startCall', netuid)
  for (const m of p.miners) if ((await net.get(S, 'uids', netuid, m)) === null) await act(`register miner ${m.slice(0, 6)}`, 'burnedRegister', netuid, m)
  const has = BigInt((await net.get(S, 'totalHotkeyAlpha', p.validator, netuid)) ?? 0); if (p.stake > 0n && has < p.stake / 10n) await act('stake to the validator', 'addStake', p.validator, netuid, p.stake)
  return netuid
}
if (import.meta.main) {
  await cryptoWaitReady(); const dir = path.join(os.homedir(), '.config/breakeven'), ring = new Keyring({ type: 'sr25519', ss58Format: 42 })
  const key = (name: string) => { const f = path.join(dir, `testnet-${name}.json`); if (!fs.existsSync(f)) { const mnemonic = mnemonicGenerate(), { address } = ring.addFromUri(mnemonic); fs.writeFileSync(f, JSON.stringify({ address, mnemonic }), { mode: 0o600, flag: 'wx' }) } const k = JSON.parse(fs.readFileSync(f, 'utf8')); return ring.addFromUri(k.mnemonic ?? k.secretPhrase ?? k.phrase) }
  const owner = key('owner'), validator = key('validator'), miners = ['miner-staking', 'miner-lending', 'miner-rewards', 'miner-lifecycle'].map(key), go = process.argv.includes('--go'), at = process.argv.indexOf('--net')
  const net = await live('wss://test.finney.opentensor.ai:443', owner), say = (s: string) => console.log(s)
  try {
    say(`owner ${owner.address}\nvalidator ${validator.address}\nminers ${miners.map((m) => m.address).join(' ')}`)
    const n = await setup(net, { owner: owner.address, validator: validator.address, miners: miners.map((m) => m.address), stake: 2_000_000_000n, most: 2_000_000_000n }, go, say, at > 0 ? Number(process.argv[at + 1]) : null); if (n !== null) say(`subnet number: ${n}`)
  } finally { await net.close() }
}
