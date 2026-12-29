import { useEffect, useState } from 'react'
interface Round { round: number; closed: number; miners: number; lists: number; hidden: number; caught: number; by: number; voted: boolean }
const when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
/** Real rounds only. With none to show, the section stays off the page. */
export function Rounds() {
  const [d, setD] = useState<{ net: number; rounds: Round[] } | null>(null)
  useEffect(() => { fetch('/rounds.json').then((r) => (r.ok ? r.json() : null)).then(setD).catch(() => setD(null)) }, [])
  if (!d?.rounds.length) return null
  return <section aria-labelledby="rounds"><h2 id="rounds">The latest rounds on subnet {d.net}</h2>
    <p className="lede">Bittensor’s test network, straight from our validator’s records. The four miners and the validator are ours. Caught counts only mistakes that the public collection did not already catch. GitHub’s computers work the rounds out again from the chain alone, compare the result with our vote, and <a href="https://github.com/egbujor-emmanuel/breakeven/blob/record/rounds.jsonl">keep a public record</a>. <a href="https://github.com/egbujor-emmanuel/breakeven/blob/main/subnet/README.md#run-a-miner-or-a-validator">You can do the same</a>.</p>
    <div className="rounds" tabIndex={0} role="region" aria-label="Rounds, newest first"><table>
      <thead><tr><th scope="col">Closed</th><th scope="col">Lists played</th><th scope="col">Mistakes hidden</th><th scope="col">Caught</th><th scope="col">By how many miners</th></tr></thead>
      <tbody>{d.rounds.map((r) => <tr key={r.round}><th scope="row">{when.format(r.closed * 1000)}</th><td>{r.lists}</td><td>{r.hidden}</td><td>{r.caught}</td><td>{r.voted ? r.by : 'Vote not accepted'}</td></tr>)}</tbody>
    </table></div></section>
}
