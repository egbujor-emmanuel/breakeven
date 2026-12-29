import { Report } from './Report.tsx'
import { Earn } from './Earn.tsx'
import { Rounds } from './Rounds.tsx'
const TRICKS = [
  ['Send an old list again', 'What the public collection already catches pays nobody. Validators also remember the lists it had to drop.'],
  ['Copy another miner', 'Entries stay locked until the round closes, and each one names its author. A copied entry is thrown out.'],
  ['Run a hundred identities', 'A mistake pays once, however many identities catch it.'],
  ['Get the answers early', 'The answers come from a number that is published after entries close.'],
  ['Send code that attacks a validator', 'A list is names, amounts and waits. Anything else is refused, and lists are played by a process that cannot read a key, write a file, start a program or reach the network.'],
  ['Send a list that never ends', 'Every list has a work limit, counted in steps, so all validators stop at the same point.'],
] as const
const HOME = 'https://github.com/egbujor-emmanuel/breakeven'
export function Below() {
  return <>
    <section className="work" aria-labelledby="signing"><h2 id="signing" tabIndex={-1}>For the people who sign releases</h2>
      <div className="intro"><p>A Bittensor release goes live once two of three keyholders sign it. Over 11 recent releases the middle wait was 22 minutes, and 8 of them were live within the hour. That is too short to work out by hand whose money the new code changes.</p>
        <p>Breakeven plays its whole collection of lists on both releases and answers on one page, within minutes. These are saved reports of real releases. The underlined digits are the ones that changed.</p></div>
      <Report />
    </section>
    <Earn />
    <Rounds />
    <section className="ruled" aria-labelledby="tricks"><h2 id="tricks">Ways to cheat, and what happens</h2>
      <dl>{TRICKS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
    </section>
    <section className="ruled" aria-labelledby="real"><h2 id="real">If a list breaks the real code</h2>
      <p className="big">That is the biggest find of all, and it stays private. The miner locks in only a fingerprint of the list. Nothing is paid until an official release fixes the mistake, so the way to earn is to tell the Bittensor team in private. The first release that fixes it pays the miner half a round.</p>
    </section>
    <footer className="foot">
      <div className="close"><div className="stand" aria-hidden="true" /><div><p className="end">Run it yourself.</p><p>Everything here can be checked from the code and the chain.</p><p className="acts"><a className="play" href={`${HOME}#readme`}>Read the code</a><a className="under" href={`${HOME}/blob/main/subnet/README.md`}>Run a miner</a></p></div></div>
      <div className="block">
        <dl><dt>Network</dt><dd>Subnet 809 on Bittensor’s test network</dd></dl>
        <dl><dt>Run by</dt><dd>The validator and the four miners are ours</dd></dl>
        <dl><dt>Safety</dt><dd><a href={`${HOME}/blob/main/THREAT_MODEL.md`}>Every attack we tested</a></dd></dl>
        <dl><dt>Drawing</dt><dd><a href="https://21st.dev/@kedhareswer/templates/isometric-portfolio-template">Based on a template by Kedhareswer Naidu</a></dd></dl>
      </div>
    </footer>
  </>
}
