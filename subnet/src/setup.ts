/** Opens the subnet and puts our keys on it. Every step first looks at the chain, so running it twice does nothing twice.
 *  node src/setup.ts            prints the plan, sends nothing
 *  node src/setup.ts --go       does it (test network) */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as rest } from 'node:timers/promises'
import { Keyring } from '@polkadot/keyring'
import { cryptoWaitReady, mnemonicGenerate } from '@polkadot/util-crypto'
import { live, whole, type Net } from './net.ts'

/** `crew` is the miners' wallet. It must not be the owner's: the chain burns all miner pay that would go to a key the subnet owner holds. */
export interface Plan {
  owner: string
  crew: string
  validator: string
  miners: string[]
  stake: bigint
  most: bigint
}
const NODE = 'wss://test.finney.opentensor.ai:443',
  S = 'subtensorModule',
  AT_ONCE = 25,
  SPARE = 25,
  NEAR = 10,
  POLL = 2_000,
  FAR_POLL = 30_000,
  LATE = 'Custom error: 6',
  FEES = 20_000_000n,
  ONE = 2 ** 64
/** The whole network opens at most one subnet every so many blocks. How many are left? */
export async function turnIn(net: Net): Promise<number> {
  return Math.max(
    0,
    whole(await net.get(S, 'lastRateLimitedBlock', { NetworkLastRegistered: null })) +
      whole(await net.get(S, 'networkRateLimit')) -
      (await net.head()),
  )
}
/** What `n` seats cost right now. Each one sold makes the next dearer; the price then falls back by itself. */
export async function seats(net: Net, netuid: number, n: number): Promise<bigint> {
  const step = Number(BigInt((await net.get(S, 'burnIncreaseMult', netuid)).bits)) / ONE
  let price = Number(await net.get(S, 'burn', netuid)),
    sum = 0
  for (let i = 0; i < n; i++) {
    sum += price
    price *= step
  }
  return BigInt(Math.ceil(sum)) + FEES
}
export async function setup(
  net: Net,
  crew: Net,
  p: Plan,
  go: boolean,
  say: (s: string) => void,
  netuid: number | null,
): Promise<number | null> {
  if (p.crew === p.owner)
    throw new Error('miners need their own wallet: the chain burns pay to keys the subnet owner holds')
  const by = async (who: Net, what: string, section: string, m: string, ...a: unknown[]) => {
    if (!go) return say(`would ${what}`)
    let r = await who.send(section, m, ...a)
    while (m === 'registerNetwork' && r.includes(LATE)) {
      await queue()
      r = await who.send(section, m, ...a)
    }
    if (r !== 'ok') throw new Error(`${what}: ${r}`)
    say(`done: ${what}`)
  }
  const act = (what: string, m: string, ...a: unknown[]) => by(net, what, S, m, ...a)
  const queue = async () => {
    for (let told = Infinity, left = 0; ; await rest(left > NEAR ? FAR_POLL : POLL)) {
      left = await turnIn(net)
      if (!left) return
      if (told - left >= 50) {
        say(`${new Date().toLocaleTimeString('en-GB')} ${left} blocks until the network lets anybody open a subnet`)
        told = left
      }
    }
  }
  const mine = async (n: number) =>
    (await net.get(S, 'subnetOwner', n)) === p.owner && (await net.get(S, 'subnetOwnerHotkey', n)) === p.validator
  if (netuid === null) {
    // A restart must find the subnet we already opened, never buy another. Only a key that has sent something can own one.
    if (whole((await net.get('system', 'account', p.owner)).nonce))
      for (let n = 1, end = whole(await net.get(S, 'totalNetworks')) + SPARE; n <= end; n += AT_ONCE) {
        const got = (
          await Promise.all(Array.from({ length: AT_ONCE }, async (_, i) => ((await mine(n + i)) ? n + i : 0)))
        ).find(Boolean)
        if (got) {
          say(`subnet ${got} is already ours`)
          return setup(net, crew, p, go, say, got)
        }
      }
    const last = BigInt(await net.get(S, 'networkLastLockCost'))
    if (last > p.most) throw new Error(`the slot may cost more than allowed (${last} units)`)
    if (go) await queue()
    await act('open a subnet', 'registerNetwork', p.validator)
    if (!go) {
      say('would then switch it on, register the miners and stake to the validator')
      return null
    }
    const total = whole(await net.get(S, 'totalNetworks'))
    for (let n = total + 2; n > 0 && netuid === null; n--) if (await mine(n)) netuid = n
    if (netuid === null) throw new Error('the subnet opened but was not found')
  } else if (!(await mine(netuid))) throw new Error(`subnet ${netuid} is not ours`)
  if (!(await net.get(S, 'firstEmissionBlockNumber', netuid)))
    await act(`switch on subnet ${netuid}`, 'startCall', netuid)
  const out: string[] = []
  for (const m of p.miners) if ((await net.get(S, 'uids', netuid, m)) === null) out.push(m)
  if (out.length) {
    const cost = await seats(net, netuid, out.length),
      has = BigInt((await net.get('system', 'account', p.crew)).data.free)
    if (cost > p.most)
      throw new Error(`joining costs ${cost} units now, more than allowed; the price falls by itself, so try later`)
    if (has < cost)
      await by(
        net,
        `give the miners' wallet ${cost - has} units to join with`,
        'balances',
        'transferKeepAlive',
        p.crew,
        cost - has,
      )
    for (const m of out) await by(crew, `register miner ${m.slice(0, 6)}`, S, 'burnedRegister', netuid, m)
  }
  const has = BigInt((await net.get(S, 'totalHotkeyAlpha', p.validator, netuid)) ?? 0)
  if (p.stake > 0n && has < p.stake / 10n) await act('stake to the validator', 'addStake', p.validator, netuid, p.stake)
  return netuid
}
if (import.meta.main) {
  await cryptoWaitReady()
  const dir = path.join(os.homedir(), '.config/breakeven'),
    ring = new Keyring({ type: 'sr25519', ss58Format: 42 })
  const key = (name: string) => {
    const f = path.join(dir, `testnet-${name}.json`)
    if (!fs.existsSync(f)) {
      const mnemonic = mnemonicGenerate(),
        { address } = ring.addFromUri(mnemonic)
      fs.writeFileSync(f, JSON.stringify({ address, mnemonic }), { mode: 0o600, flag: 'wx' })
    }
    const k = JSON.parse(fs.readFileSync(f, 'utf8'))
    return ring.addFromUri(k.mnemonic ?? k.secretPhrase ?? k.phrase)
  }
  const owner = key('owner'),
    validator = key('validator'),
    crew = key('crew'),
    miners = ['paid-staking', 'paid-lending', 'paid-rewards', 'paid-lifecycle'].map(key),
    go = process.argv.includes('--go'),
    at = process.argv.indexOf('--net')
  const net = await live(NODE, owner),
    hands = await live(NODE, crew),
    say = (s: string) => console.log(s)
  try {
    say(
      `owner ${owner.address}\nminers' wallet ${crew.address}\nvalidator ${validator.address}\nminers ${miners.map((m) => m.address).join(' ')}`,
    )
    const n = await setup(
      net,
      hands,
      {
        owner: owner.address,
        crew: crew.address,
        validator: validator.address,
        miners: miners.map((m) => m.address),
        stake: 2_000_000_000n,
        most: 2_000_000_000n,
      },
      go,
      say,
      at > 0 ? Number(process.argv[at + 1]) : null,
    )
    if (n !== null) say(`subnet number: ${n}`)
  } finally {
    await net.close()
    await hands.close()
  }
}
