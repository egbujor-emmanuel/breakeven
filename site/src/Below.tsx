import { Report } from './Report.tsx'
import { Rounds } from './Rounds.tsx'
const STEPS = [
  ['Miners lock their lists.', 'A list is a few plain money actions, never a program. It goes onto the Bittensor chain locked to a random number that does not exist yet, so nobody can read it or copy it.'],
  ['The number arrives and everything opens.', 'Every 90 minutes a public random number unlocks all entries at once. The chain opens them itself.'],
  ['The same number hides the mistakes.', 'It picks up to 40 single instructions, each broken in its own copy of the real code. Nobody knew them while entries were open, and that includes us.'],
  ['Validators play every list.', 'A mistake is caught when the books stop adding up, somebody ends up with different money, or the chain stops.'],
  ['The first list to catch it is paid.', 'The first 8 mistakes that somebody catches pay one eighth each. A list that is already in the public collection earns nothing, and a share nobody earned is burned.'],
] as const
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
        <p>That is too short to work out by hand whose money the new code changes. Breakeven plays its whole collection of lists on both releases and answers on one page, in about half a minute.</p>
        <p>These are saved reports of real releases. The marked digits are the ones that changed.</p></div>
      <Report />
    </section>
    <section aria-labelledby="round"><h2 id="round">How a miner earns</h2>
      <p className="lede">Between releases, miners compete to build the collection. Their lists are tested against mistakes hidden in copies of the real code.</p>
      <ol className="steps">{STEPS.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
    </section>
    <Rounds />
    <section aria-labelledby="tricks"><h2 id="tricks">Ways to cheat, and what happens</h2>
      <dl className="tricks">{TRICKS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
    </section>
    <section aria-labelledby="real"><h2 id="real">If a list breaks the real code</h2>
      <p className="lede">That is the biggest find of all, and it stays private. The miner locks in only a fingerprint of the list and tells the Bittensor team in private. Once a release has fixed it, the miner opens the list and earns half a round.</p>
    </section>
  </>
}
