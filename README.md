# Breakeven

[![checks](https://github.com/egbujor-emmanuel/breakeven/actions/workflows/ci.yml/badge.svg)](https://github.com/egbujor-emmanuel/breakeven/actions/workflows/ci.yml)
[![live site](https://img.shields.io/badge/live-breakeven--subnet.pages.dev-1f43ff)](https://breakeven-subnet.pages.dev)
[![subnet 809](https://img.shields.io/badge/Bittensor_test_network-subnet_809-14161c)](subnet/README.md)
[![licence MIT](https://img.shields.io/badge/licence-MIT-14161c)](LICENSE)

**When Bittensor changes the code that holds people's money, does the money still add up? Breakeven answers on one page, before the release is signed.**

[![Pressing "Play the list" on the site. Bittensor's real code runs twice, and about 30 of subnet 2's coins go missing in the copy with a mistake in it](docs/images/play.gif)](https://breakeven-subnet.pages.dev)

Bittensor's code changes about every two days, and one small mistake in it can make people's coins disappear. Breakeven runs the old and the new version side by side on a private copy, does the same everyday things on both, and shows who ends up with more or less. Miners are paid for finding the actions worth trying.

| Start here | What it is |
|---|---|
| **[Open the site](https://breakeven-subnet.pages.dev)** | Play a list on Bittensor's real code in your browser. No wallet |
| **[Watch the film](https://github.com/egbujor-emmanuel/breakeven/releases/tag/film)** | 2 minutes 49 seconds: the problem, the answer, and how a keyholder and a miner use it |
| **[Five-minute tour](JUDGES.md)** | What to press and what it shows, minute by minute |
| **[Run a miner](subnet/README.md)** | One command, no server, no open port |
| **[Public check](https://github.com/egbujor-emmanuel/breakeven/blob/record/rounds.jsonl)** | GitHub's computers work our rounds out again from what is on the chain, starting from the lists the subnet began with, and write down whether our vote was right |
| **[Pitch deck](deck/breakeven.pdf)** | Nine slides |
| **[Round records](evidence/testnet/rounds)** | Rounds of subnet 809, each ready to be worked out again |

[![Demo film, 2 minutes 49 seconds](docs/images/film.png)](https://github.com/egbujor-emmanuel/breakeven/releases/download/film/breakeven.mp4)

## Check it yourself

**In your browser, about ten seconds.** Open [the site](https://breakeven-subnet.pages.dev) and press "Play the list". Your browser runs Bittensor's released code twice, once with a mistake hidden in it, and the letter V rises by the amount that went missing. Change a person or an amount and play again, or switch to two real releases. Every result has its own link.

![The list on the left, and both sets of books on the right. Subnet 2's coins are 29.999999892 short in the copy with the mistake](docs/images/books.png)

**On your machine**, with Node 24 or newer. No keys, no wallet, about 100 MB of downloads.

```
git clone https://github.com/egbujor-emmanuel/breakeven
cd breakeven
npm install
npm run releases
npm run check
```

| Command | What you see |
|---|---|
| `npm run releases` | Seven official releases, each checked against the Bittensor team's published fingerprint |
| `npm run check` | Our last finished round: entries and vote read from the chain, scored again on your machine, and compared. It starts from the copy of the collection that ships with this code; `npm run check -- --from-start` rebuilds that from the chain too, and takes longer |
| `npm run compare -- runtimes/v600.wasm runtimes/v601.wasm` | The one page: whose money changes, by how much, the shortest list of actions that shows it, and whether the books balance |
| `npm run replay -- evidence/testnet/rounds/19579.json` | One round scored again from its public record |
| `npm test` | Every test, including a whole round played on Bittensor's own code |
| `npm run evidence` | `ok` beside every number on this page |

[REPRODUCE.md](REPRODUCE.md) has the same from an empty folder, with what you should see at each step.

## Measured

| What | Result | Where it comes from |
|---|---|---|
| Hidden mistakes in rounds 19574 to 19584 | 400 hidden. Miners were paid for 20, and the public collection already caught 126 more | [Every record](evidence/testnet/rounds). Round 19574 is the first under all of today's pay rules. Nobody sent lists in 19581, so it hid nothing |
| What miners added to the lists we began with | Of 146 mistakes caught, our first 20 lists catch 92. The other 54 were caught only because miners kept sending lists | [evidence/added](evidence/added/result.txt), `node lab/added.ts` |
| Places where a mistake can be hidden | 9,859 in release 603. All lists together have reached 2,761, up from 2,023 | Same file |
| Specialists against one general tool, same search budget | 71 against 49, of 240 hidden mistakes | [evidence/contest-2](evidence/contest-2) |
| Playing 220 lists on two releases | 286 seconds on a small laptop that was also running the subnet | [v602-v603.txt](evidence/releases/v602-v603.txt) |
| Each extra miner | About 35 seconds more for a validator in a 90-minute round. This 2013 laptop has room for about 80 | [evidence/scale](evidence/scale/README.md) |
| Browser and Node | The same list ends in the same state, to the last bit | [same-answer.txt](evidence/browser/same-answer.txt) |
| Time a release waits before it goes live | 22 minutes in the middle, over 11 releases. A twelfth, v500, was replaced before it was signed and is not counted | [signing-window.txt](evidence/releases/signing-window.txt) |
| Tests | 180 pass, 0 fail, on GitHub's computers | [github.txt](evidence/tests/github.txt) |
| Site audit (Lighthouse, phone) | 100 for accessibility, best practices, SEO and agentic browsing | [lighthouse.json](evidence/site/lighthouse.json) |

The validator and the four miners behind these rounds are ours.

## What it found in Bittensor's own history

Two of three keyholders sign a release, and it goes live. This is the page they would read first, for release 601:

![The report on releases 600 and 601. Books balance. Dave's loan is refused by the new release, and two fees differ](docs/images/report.png)

| Upgrade | Result |
|---|---|
| [507 to 508](evidence/releases/v507-v508.txt) | The books were out on 507 and exact on 508. The report shows the team's own fix of 16 December working |
| [600 to 601](evidence/releases/v600-v601.txt) | Books balance. Dave locks 9 coins, then borrows against 30 more: 600 allowed it, 601 refuses it, as the team had announced. The lists we started with missed this. A list from one of our miners on the test network found it. Two fees also differ, by 0.000275 and 0.00016625 TAO |
| [601 to 602](evidence/releases/v601-v602.txt) | Books balance, nobody's money changes |
| [602 to 603](evidence/releases/v602-v603.txt) | Books balance, nobody's money changes |

While opening our subnet we also found three wrong starting values in Bittensor's own guides, checked them against the code and the test network, and sent the team the correction: [pull request 3603](https://github.com/RaoFoundation/subtensor/pull/3603).

The Bittensor team already checks its own totals, rehearses upgrades on a copy of the main network, and tests lending with random actions. Breakeven adds the question those leave open: not only whether the totals hold, but which person ends up with a different amount, shown in the fewest steps, by a collection that grows every round.

## How the subnet works

![One real round of subnet 809 in five sheets, from the locked entries at the bottom to the paid miners at the top](docs/images/round.png)

<details><summary>The same thing as a flow chart</summary>

```mermaid
flowchart LR
  M[Miner writes short lists of money actions] -->|locked to a future public random number| C[(Bittensor chain)]
  D[drand publishes the number] --> C
  C -->|opens every entry itself| V[Validator]
  D -->|same number picks the hidden mistakes| V
  V --> R[Real released code]
  V --> B[Copies with one mistake each]
  R --> J{Do the books balance?}
  B --> J
  J -->|first list to catch each mistake| P[Weights, locked the same way]
  P --> C
  J -->|every sound list| K[Public collection]
  K --> S[One page for the people who sign]
```

</details>

1. **Miners lock their lists.** Up to 12 lists, 240 blocks long in all. A list is names, amounts and waits, never a program.
2. **One number opens everything.** Every 90 minutes a public random number opens all entries at once, and picks which single instructions to break in copies of the real code. Nobody, including us, knows the answers while entries are open.
3. **Validators play every list** on the real code and on the broken copies.
4. **The first list to catch a mistake is paid.** First means first on the chain. Up to 40 mistakes are hidden, and the first 8 that somebody catches pay one eighth each. A mistake the public collection already catches pays nobody. A share nobody earned is burned.
5. **Every sound list joins the collection**, up to 200 lists. `npm run compare` plays the whole collection on every new release, and names the miner behind each find.
6. **A new release pays more.** In the round a release goes live, the first lists to show more trouble in it than the collection does share up to half the pay.
7. **A list that breaks today's code is never sent open.** The miner locks in its fingerprint instead. Nothing is paid until an official release fixes the mistake, so the way to earn is to tell the Bittensor team in private. The first release that fixes it pays the miner half a round, once.

![Ten rounds of 40 hidden mistakes between 19574 and 19584. Solid squares were caught by a miner, hatched ones were already caught by the collection](docs/images/rounds.png)

*Rounds 19574 to 19584, without 19581, which had no entries. Solid squares were caught by a miner first, hatched ones by the public collection. Times are UTC.*

## Every part of Bittensor it uses

| Part | What it does here | Code |
|---|---|---|
| Released chain code | The thing being tested, byte for byte the version running on the network | [get.ts](engine/src/get.ts), [runtime.ts](engine/src/runtime.ts) |
| Commitments | Hold every entry on the chain, so miners run no server | [miner.ts](subnet/src/miner.ts), [gather.ts](subnet/src/gather.ts) |
| Timelock encryption | The chain opens the entries itself. No validator can peek and no miner can hold back | [lock.ts](subnet/src/lock.ts) |
| drand numbers stored on the chain | Close each round and choose the hidden mistakes | [clock.ts](subnet/src/clock.ts), [gather.ts](subnet/src/gather.ts) |
| Commit-reveal weights | Validators cannot copy each other's scores | [validator.ts](subnet/src/validator.ts), [epoch.ts](subnet/src/epoch.ts) |
| Burn through the owner's key | The subnet never pays for work nobody did | [weights.ts](subnet/src/weights.ts) |
| The code the main network ran, block by block | Every validator plays a round on the code that ran when it closed, and sees when a new release went live | [watch.ts](subnet/src/watch.ts) |

## Does knowing the chain pay?

We hid 240 mistakes in Bittensor's real code and gave each side the same search budget and the same number of entries, all locked before the mistakes were drawn.

| Side | Caught |
|---|---|
| Four specialists we wrote, each knowing one corner of the chain | **71** |
| One tool given everything the four specialists know | 67 |
| One general tool that knows nothing about Bittensor | 49 |
| The same general tool, split into four copies | 48 |

The specialists caught 22 that the general tool missed, and missed none that it caught. Copying a tool gains nothing. Knowing something others don't is what earns.

**Why not just run one good tool ourselves?** The tool that caught 67 had to be told everything the four specialists know. Somebody has to know it first, and every release brings code that nobody has explored yet. A subnet is how that knowledge gets bought, one corner at a time, from whoever has it. Method and full numbers: [evidence/contest-2](evidence/contest-2).

## Safe to run

- **A list contains no code.** Anything outside a small set of plain values is refused before the chain sees it.
- **Lists are played by separate processes** that can read no key, write no file, start no program and reach no network. The program that decides the pay never runs a list.
- **A list that breaks the real code stays on the miner's computer.** Only its fingerprint is sent until a release has fixed it, and the validator leaves such a list out of every record it writes.

[THREAT_MODEL.md](THREAT_MODEL.md) names the test behind each of these.

## Who pays

Emissions pay miners to build the collection, and the people who sign Bittensor's releases read the page free. Teams that ship upgrades that move money, on Bittensor or on any chain built with the same kit, pay for a private round against code they have not released yet. The plan and its sources are in [SUBMISSION.md](SUBMISSION.md).

## For judges

| Criterion | Weight | Where to see it |
|---|---|---|
| Incentive mechanism | 30 | [How the subnet works](#how-the-subnet-works), and every attack with its test in [THREAT_MODEL.md](THREAT_MODEL.md) |
| Technical execution | 25 | `npm run check` scores a real round again on your machine and compares it with our vote. [Every part of Bittensor it uses](#every-part-of-bittensor-it-uses) |
| Market relevance | 15 | [What it found in Bittensor's own history](#what-it-found-in-bittensors-own-history) |
| Suitability for Bittensor | 10 | [Does knowing the chain pay?](#does-knowing-the-chain-pay) |
| Scalability and economics | 10 | [Measured](#measured), [evidence/scale](evidence/scale/README.md) |
| Go-to-market | 10 | [SUBMISSION.md](SUBMISSION.md#go-to-market) |

## Where things are

| Folder | What it holds |
|---|---|
| [engine](engine) | The private copy of the chain, the money rules, the comparison and the one-page report |
| [subnet](subnet) | Miner, validator, timelock, weights and the sandbox |
| [site](site) | The page that runs the engine in a browser |
| [corpus](corpus) | The public collection of lists |
| [evidence](evidence) | Saved reports, measurements and results |

Licence: [MIT](LICENSE).
