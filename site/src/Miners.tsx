/** Who mined, what they caught and what the chain has paid them, and what nobody would have caught without them. */
import { useEffect, useState } from 'react'
import { edgeOf, fillOf } from './Tones.tsx'
interface Miner { uid: number; key: string; knows: string; entries: number; lists: number; caught: number; holds: string; last: { round: number; block: number } }
interface Crew { net: number; block: number; at: number; first: number; last: number; caught: number; start: number; startLists: number; reached: number; places: number; miners: Miner[] }
const BLOCK = 'https://polkadot.js.org/apps/?rpc=wss%3A%2F%2Ftest.finney.opentensor.ai%3A443#/explorer/query/'
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), n = (x: number): string => x.toLocaleString('en-US')
/** Two decimals are enough to compare miners. Cut, never rounded up. */
const short = (units: string): string => { const cents = BigInt(units) / 10_000_000n; return `${n(Number(cents / 100n))}.${String(cents % 100n).padStart(2, '0')}` }

export function Miners() {
  const [c, setC] = useState<Crew | null>(null)
  useEffect(() => { fetch('/miners.json').then((r) => (r.ok ? r.json() : null)).then(setC).catch(() => setC(null)) }, [])
  if (!c) return null
  const more = c.caught - c.start
  return <div className="crew">
    <div><h3>{more} of {c.caught} mistakes were caught only because miners kept sending lists</h3>
      <div className="share"><svg aria-hidden="true"><rect x={0.5} y={0.5} width={`${(c.start / c.caught) * 100}%`} height={39} fill={fillOf('known', 'round-hatch')} stroke={edgeOf('known')} /><rect x={`${(c.start / c.caught) * 100}%`} width={`${(more / c.caught) * 100}%`} height={40} fill={fillOf('paid', 'round-hatch')} /></svg></div>
      <p className="shares"><span>{c.start}: our first {c.startLists} lists catch these too</span><span>{more}: they miss these</span></p>
      <p>We played our first lists again on every mistake that was caught in rounds {c.first} to {c.last}. There is plenty left to earn: all lists together have reached {n(c.reached)} of the {n(c.places)} places where a mistake can be hidden, and every release brings new code.</p></div>
    <table className="pays"><caption className="visually-hidden">The four miners, which are ours, since round {c.first}</caption>
      <thead><tr><th scope="col">Miner, and where it looks</th><th scope="col">Lists sent</th><th scope="col">Caught first</th><th scope="col">Test coins held</th><th scope="col">Last entry</th></tr></thead>
      <tbody>{c.miners.map((m) => <tr key={m.uid}><th scope="row"><b title={m.key}>{m.key.slice(0, 6)}</b><span>{m.knows}</span></th><td>{m.lists}</td><td>{m.caught}</td><td>{short(m.holds)}</td><td><a href={BLOCK + m.last.block} aria-label={`Block ${m.last.block}, where the last entry of miner ${m.key.slice(0, 6)} stands on the chain`}>{n(m.last.block)}</a></td></tr>)}</tbody>
      <tfoot><tr><td colSpan={5}>Coins of subnet {c.net} on the test network, as the chain had them at block <a href={BLOCK + c.block}>{n(c.block)}</a>, {day.format(c.at * 1000)}.</td></tr></tfoot></table>
  </div>
}
