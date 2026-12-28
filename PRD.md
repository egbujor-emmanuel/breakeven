# Breakeven: product plan

Source of truth. Read the section you are building before writing code. Figures marked (measure) are filled in from `evidence/` and nowhere else.

## 1. The problem

Bittensor ships new chain code about once every two days (13 releases in December 2026 up to the 28th). Each one moves real money. On 16 December the team merged PR #3490, which reports that one of the chain's own money counters was wrong on 135 of 139 subnets. They fixed it and now enforce the exact rule. That is the pattern this product serves: a money rule holds until a release breaks it in a way nobody thought to try.

The team already has tests: state checks, a fuzz test for lending, mainnet clone regressions. Each covers what its author thought of. Breakeven pays strangers to think of the rest, before the release goes live.

**The moment that matters.** A finished release becomes a public proposal, and goes live once 2 of 3 keyholders sign. Measured on the main chain for 11 releases from v497 to v603: the median was 110 blocks, about 22 minutes, and 8 of the 11 went live within an hour (`evidence/releases/signing-window.txt`; v500 left out because v501 replaced it). In that time nobody can work out by hand whose money the new code changes. Breakeven's answer is ready within minutes: here are the people who end up with a different amount, the shortest list of actions that shows it, and whether the books still balance. The keyholders sign, or ask first.

## 2. The product in one sentence

Miners send short lists of ordinary money actions; validators play them on a private copy of the real chain code and pay for every list that makes the books stop adding up.

## 3. One round

1. **Open.** The round names the chain release, the starting world and the closing block. It also names the future public random number (drand round) that will choose the hidden bugs.
2. **Commit.** A miner puts the hash of its lists on chain before the close. Nobody can see or copy them.
3. **Reveal.** After the close, miners hand the lists to validators, who check them against the hash.
4. **Hide.** The random number now exists. It shuffles every hiding place in the money code. Validators walk that order and hide one small bug at each place where it would change at least one number during some list, up to the round's quota. One play per list settles that for every place at once, exactly, so validators never waste time on bugs a list cannot catch.
5. **Play.** Each list runs on the real code and on the broken copies. A bug counts as caught when the books stop adding up, somebody ends up with different money, or the chain stops.
6. **Pay.** Each hidden bug pays once, to the earliest committed list that catches it, and only if the public collection of old lists does not already catch it.
7. **Keep.** Lists that earned something join the public collection, which any developer can run against the next release.

## 4. Why the scoring is hard to cheat

| Attempt | What happens |
|---|---|
| Copy another miner | Lists are hidden until the close; afterwards they are in the public collection and earn nothing |
| Run many identities | A bug pays once, however many identities catch it |
| Guess the hidden bugs | They are chosen by a public random number that does not exist until entries are closed |
| Validator tells a friend | The validator does not know the bugs before the close either |
| Give different lists to different validators | The on-chain hash allows exactly one version |
| Send code that attacks the validator | A list is plain data: names, numbers and waits. Anything else is refused before the chain sees it |
| Send a list that runs forever | Limits on steps, waits, size and instructions executed; the limit is the same on every machine |
| Validator copies others' scores | Weights are committed and revealed later (Bittensor's own commit-reveal) |

If no list catches a hidden bug, its share is burned. The subnet never pays for nothing.

## 5. When a list breaks the real code

This is the jackpot and the danger. The list must not become a public recipe.

1. The miner runs the same free engine locally, so it knows first.
2. It locks the list with the Bittensor team's public key and commits the hash on chain, which fixes who was first.
3. Validators see only that a locked report exists.
4. When a release fixes the problem, the list is opened. Anyone can check that it breaks the old release and passes the new one. That check releases the reward. No one has to be trusted, including us.

If an ordinary entry turns out to break the real code, the validator software withholds the list from every public record and seals it the same way.

## 5b. Comparing two releases

Two copies of the same practice network. One keeps the old release, one takes the upgrade the way the real network does, one-off work included. The same list plays on both. The report names everyone whose money differs, every action that now gets a different answer, and any book that moved.

Checked against history: between v507 and v508 it finds the team's own 16 December fix (books 138 and 146 units out become exactly 0). Between v602 and v603 it reports nothing on all 21 lists. Between v600 and v601 it reports two actions that cost slightly more; that release announced tunable fees.

The code is public on GitHub before the proposal. Never say nobody could have looked earlier.

## 6. The money rules

All read from the chain's own state after every block.

- **Coins:** what every wallet holds equals what the chain says exists.
- **Stake:** TAO in all pools equals the total stake counter.
- **Subnet:** the team's own formula from PR #3490. Coins issued for a subnet equal stake, protocol coins, burned coins, everything waiting to be paid, and coins held in open longs.
- **Same result:** on a broken copy, everyone must still hold exactly what they hold on the real code.

## 7. Parts

| Part | Job |
|---|---|
| `engine/` | Runs the released chain code in Node or a browser tab. One block about 14 ms |
| `lab/` | The contest between many miners and one tool, with rules committed before the run |
| `subnet/` | Miner and validator programs (Python, Bittensor SDK 11), calling the engine |
| `site/` | Break it yourself: a judge edits a list and sees the books move, in about ten seconds, no wallet |
| `corpus/` | Lists that earned something; one command runs them against any release |
| `evidence/` | Every public number, with the file it comes from |

## 8. What must be true before we submit

- The crowd-versus-tool contest is published whichever way it goes.
- The same list gives the same answer on two different machines and in a browser.
- The team's own past bug (fixed by #3490) is caught on the old release, and the same list passes on the new one.
- Every attack in section 4 has a named test.
- A live test network subnet with at least one validator and several miners, scored by this mechanism.
- An outside check: the collection offered to the Bittensor team as a regression pack.

## 9. Who pays when emissions stop

Teams that build chains on the same kit (Substrate) ship upgrades that move money and buy audits before each one. They pay for a private round against their unreleased code. Bittensor subnets are the first users, because the engine already knows their rules.

## 10. Safety of the people running it

- No list contains a program. Validators never run a stranger's code.
- The machine that plays lists holds no wallet key. A separate signer accepts numbers only.
- The site never asks for a wallet.
