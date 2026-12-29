import { Report } from './Report.tsx'
import { Earn } from './Earn.tsx'
import { Rounds } from './Rounds.tsx'
const TRICKS = [
  ['Copy another miner', 'Entries stay locked until the round closes, and each one names its author. A copied entry is thrown out.'],
  ['Run a hundred identities', 'A mistake pays once, however many identities catch it.'],
  ['Get the answers early', 'The answers come from a number that is published after entries close.'],
  ['Send code that attacks a validator', 'A list is names, amounts and waits. Anything else is refused, and lists are played by a process that cannot read a key, write a file or start a program.'],
  ['Send a list that never ends', 'Every list has a work limit, counted in steps, so all validators stop at the same point.'],
] as const
export function Below() {
  return <>
    <section className="split" aria-labelledby="signing">
      <div><h2 id="signing">For the people who sign releases</h2>
        <p>A Bittensor release goes live once two of three keyholders sign it. Over 11 recent releases the middle wait was 22 minutes, and 8 of them were live within the hour.</p>
        <p>That is too short to work out by hand whose money the new code changes. Breakeven plays its whole collection of lists on both releases and answers on one page, within minutes.</p>
        <p>These are saved reports of real releases. The marked digits are the ones that changed.</p></div>
      <Report />
    </section>
    <Earn />
    <Rounds />
    <section aria-labelledby="tricks"><h2 id="tricks">Ways to cheat, and what happens</h2>
      <div className="versus"><p className="band" aria-hidden="true"><span>What somebody tries</span><span>What happens</span></p><dl className="tricks">{TRICKS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></div>
    </section>
    <section aria-labelledby="real"><h2 id="real">If a list breaks the real code</h2>
      <p className="lede">That is the biggest find of all, and it stays private. The miner locks in only a fingerprint of the list and tells the Bittensor team in private. Once a release has fixed it, the miner opens the list and earns half a round.</p>
    </section>
    <footer className="foot"><p>Breakeven is subnet 809 on Bittensor’s test network.</p><nav aria-label="Project"><a href="https://github.com/egbujor-emmanuel/breakeven#readme">Code</a><a href="https://github.com/egbujor-emmanuel/breakeven/blob/main/subnet/README.md">Run a miner</a><a href="https://github.com/egbujor-emmanuel/breakeven/blob/main/THREAT_MODEL.md">Every attack we tested</a></nav></footer>
  </>
}
