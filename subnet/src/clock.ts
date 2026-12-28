/** Rounds follow drand, the public random clock, not anybody's computer. Round k closes when random number k * STEP is published. */
import { roundAt, timeOf } from './lock.ts'
/** 1,800 numbers, 90 minutes: longer than one Bittensor epoch, because the chain gives each miner 3,100 free bytes per epoch. */
export const STEP = 1800
export const closes = (k: number): number => k * STEP
export const closeTime = (k: number): number => timeOf(closes(k))
/** The round that is open for entries now. */
export const openRound = (now = Date.now() / 1000): number => Math.floor((roundAt(now) - 1) / STEP) + 1
