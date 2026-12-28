/** Reads a hotkey from the file Bittensor's own wallet tool writes. The secret stays in this process and is never printed. */
import fs from 'node:fs'
import { Keyring } from '@polkadot/keyring'
import type { KeyringPair } from '@polkadot/keyring/types'
import { cryptoWaitReady } from '@polkadot/util-crypto'
export async function hotkey(file: string): Promise<KeyringPair> {
  await cryptoWaitReady()
  let k: any
  try {
    k = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    throw new Error(`${file} is not a readable key file; an encrypted key must be unlocked first`)
  }
  const secret = k.secretPhrase ?? k.mnemonic ?? k.phrase ?? k.secretSeed
  if (typeof secret !== 'string') throw new Error(`${file} holds no secret this program understands`)
  const pair = new Keyring({ type: 'sr25519', ss58Format: 42 }).addFromUri(secret),
    says = k.ss58Address ?? k.address
  if (says && says !== pair.address) throw new Error(`${file} says ${says}, but its secret belongs to ${pair.address}`)
  return pair
}
