/** Rounds follow drand, the public random clock, not anybody's computer. Round k closes when random number k * STEP is published. */
import { roundAt, timeOf } from './lock.ts'
/** 1,800 numbers, 90 minutes: longer than one Bittensor epoch, because the chain gives each miner 3,100 free bytes per epoch. */
export const STEP = 1800
export const closes = (k: number): number => k * STEP
export const closeTime = (k: number): number => timeOf(closes(k))
/** The round that is open for entries now. */
export const openRound = (now = Date.now() / 1000): number => Math.floor((roundAt(now) - 1) / STEP) + 1
/** Everybody reads a round at the same moment: the chain as it stood four minutes after the close. The chain opens entries about 24 seconds after it.
 *  A validator that is early, late or new therefore sees exactly the same entries. */
export const GRACE = 240
export const readTime = (k: number): number => closeTime(k) + GRACE
/** Seconds. Validators read the last round in the first minutes of the next one, so miners leave those free. An entry sent in them counts as sent at their end: rushing wins nothing. */
export const QUIET = 600
/** Three rules came while subnet 809 was running: rushing wins nothing, dropped lists are remembered (collection.ts), and a release counts in the round it goes live (scoring.ts). Its older rounds are worked out by the rules they were scored under. */
const SINCE = 19584
export const newRules = (netuid: number, round: number): boolean => netuid !== 809 || round >= SINCE
