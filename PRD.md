# Breakeven: product plan

Source of truth. Read the section you are building before writing code. Figures marked (measure) are filled in from `evidence/` and nowhere else.

## 1. The problem

Bittensor ships new chain code about once every two days (13 releases in December 2026 up to the 28th). Each one moves real money. On 16 December the team merged PR #3490, which reports that one of the chain's own money counters was wrong on 135 of 139 subnets. They fixed it and now enforce the exact rule. That is the pattern this product serves: a money rule holds until a release breaks it in a way nobody thought to try.

The team already has tests: state checks, a fuzz test for lending, mainnet clone regressions. Each covers what its author thought of. Breakeven pays strangers to think of the rest, before the release goes live.

**The moment that matters.** A finished release becomes a public proposal, and goes live once 2 of 3 keyholders sign. Measured on the main chain for 11 releases from v497 to v603: the median was 110 blocks, about 22 minutes, and 8 of the 11 went live within an hour (`evidence/releases/signing-window.txt`; v500 left out because v501 replaced it). In that time nobody can work out by hand whose money the new code changes. Breakeven's answer is ready within minutes: here are the people who end up with a different amount, the shortest list of actions that shows it, and whether the books still balance. The keyholders sign, or ask first.

## 2. The product in one sentence

Miners send short lists of ordinary money actions; validators play them on a private copy of the real chain code and pay for every list that makes the books stop adding up.

## 3. One round

1. **Open.** Rounds follow drand, the public random clock. Round k closes the moment random number k × 1,800 is published, every 90 minutes.
2. **Lock.** A miner locks up to 12 lists, 240 blocks long in all, to that future number and puts them on the Bittensor chain itself (`Commitments`, free, about 400 bytes). Nobody can read them yet, not even the validators.
3. **Open by itself.** When the number is published, the chain opens every entry in its next blocks. Miners run no server and open no port. Nobody can hold back an entry, and every validator reads the same one.
4. **Hide.** The same random number shuffles every hiding place in the money code. Validators walk that order and hide one small bug at each place where it would change at least one number during some list. A round hides up to 40 this way and stops early once 8 have been caught. One play per list settles that for every place at once, exactly, so validators never waste time on bugs a list cannot catch.
5. **Play.** Each list runs on the real code and on the broken copies. A bug counts as caught when the books stop adding up, somebody ends up with different money, or the chain stops.
6. **Pay.** The first 8 bugs that somebody catches pay one eighth each. A bug pays once, to the earliest committed list that catches it, and only if the public collection of old lists does not already catch it.
7. **Keep.** Every sound list the chain opened joins the public collection. Nobody keeps it for the others: every validator works it out from the chain's own history, so all of them hold the same one (`npm run collection`). `npm run compare` plays all of it on the next release.

## 4. Why the scoring is hard to cheat

| Attempt | What happens |
|---|---|
| Copy another miner | Entries are locked until the close, and each box names its author, so a copied box is void. Once a round is open, all its sound lists are in the public collection, and what the collection catches earns nothing, even if that list was never paid |
| Run many identities | A bug pays once, however many identities catch it |
| Guess the hidden bugs | They are chosen by a public random number that does not exist until entries are closed |
| Validator tells a friend | The validator does not know the bugs before the close either |
| Give different lists to different validators | There is one copy, on the chain |
| Send code that attacks the validator | A list is plain data: names, numbers and waits. Anything else is refused before the chain sees it |
| Send a list that runs forever | Limits on steps, waits and size. A broken copy may use 5 times the work the real code needed, counted in steps, so every machine stops at the same point |
| Validator copies others' scores | Votes are locked the same way and opened by the chain at the next epoch |

If no list catches a hidden bug, its share goes to the owner key, which the chain burns. The subnet never pays for nothing.

Half the hidden bugs go only to places the public collection has never touched. Without this, a growing collection would leave nothing to earn; with it, a miner who opens new ground is paid for exactly that.

In the round a release goes live on the main network, up to half the pay goes to it. The chain says which code ran when the round opened and when it closed, so every validator agrees. The first miner whose list shows the release is worse than the public collection already shows (money moves, books off, chain stops) earns one sixth of the round for each level. The hidden bugs share what is left.

## 5. When a list breaks the real code

This is the jackpot and the danger. The list must not become a public recipe.

1. The miner runs the same free engine locally, so it knows first. Its program keeps the list in a private file and never sends it as an ordinary entry, because the chain opens those to everybody.
2. It puts only a fingerprint of the list, the miner's name and a secret number into its next entry. The chain records who had it and when.
3. The miner tells the Bittensor team in private. The software cannot check that they did; what it checks is that a release fixed it, and nothing is paid before then.
4. When a release does, the miner's program opens the list. Every validator plays it on the code that ran before and on the code that runs now. If it broke the first, no longer breaks the second, and was locked in before the fixed code was built, it earns half that round. Only the first official release that fixes a list pays for it, and each release pays one such find. No one has to be trusted, including us.

A list that breaks the real code and is sent open anyway earns nothing, and the validator leaves it out of every record it writes. The chain has already shown it by then; no software can undo that, which is why the miner's program refuses to send it.

## 5b. Comparing two releases

Two copies of the same practice network, not a copy of everybody's real accounts. One keeps the old release, one takes the upgrade the way the real network does, one-off work included. The same list plays on both. The report names everyone whose money differs, every action that now gets a different answer, and any book that moved.

Checked against history: between v507 and v508 it finds the team's own 16 December fix (books 148 and 150 units out become exactly 0). Between v602 and v603 it reports nothing. Between v600 and v601 the miners' lists find that release's main money change, which our own lists missed: a loan that was allowed is now refused, as the team had announced. Two fees also differ slightly.

The lists come from strangers and this may be a keyholder's own computer, so they only ever run inside the same locked-down players the validator uses.

The code is already public on GitHub before the proposal, so a comparison can start earlier than the proposal.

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
| `subnet/` | Miner, validator, referee, locked-down players, release watcher (TypeScript, runs on Windows, Mac and Linux) |
| `site/` | Break it yourself: a judge edits a list and sees the books move, in about ten seconds, no wallet |
| `corpus/` | The collection the subnet starts from; one command runs them against any release |
| `evidence/` | Every public number, with the file it comes from |

## 8. What has to stay true

- The crowd-versus-tool contest is published whichever way it goes.
- The same list gives the same answer on two different machines and in a browser.
- The team's own past bug (fixed by #3490) is caught on the old release, and the same list passes on the new one.
- Every attack in section 4 has a named test.
- A live test network subnet with at least one validator and several miners, scored by this mechanism.
- The miners' lists show something on a real release that our own lists did not.

## 9. Who pays when emissions stop

Teams that build chains on the same kit (Substrate) ship upgrades that move money and buy audits before each one. They pay for a private round against their unreleased code. Part of each payment buys the subnet's coin and burns it. Bittensor subnets are the first users, because the engine already knows their rules.

## 10. Safety of the people running it

- No list contains a program. Validators never run a stranger's code.
- Lists are played in separate processes, as many as the computer has spare cores for. They cannot read a key, write a file, start a program or reach the network (`subnet/test/sandbox.test.ts`).
- The site never asks for a wallet.
