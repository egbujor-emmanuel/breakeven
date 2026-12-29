# Breakeven

[Try it](https://breakeven-subnet.pages.dev) · [Five-minute tour](JUDGES.md) · [Run a miner](subnet/README.md) · [Round records](evidence/testnet) · [Rounds checked by GitHub](https://github.com/egbujor-emmanuel/breakeven/blob/record/rounds.jsonl)

**When Bittensor changes the code that holds people's money, does the money still add up?** Breakeven answers on one page, before the release is signed.

Say Dave borrows 12 TAO, puts down 30 coins, and pays it back. With one wrong comparison in the new code, his 30 coins never return, and nobody notices until somebody tries exactly that. Breakeven pays people to try it first.

## Try it

**[On the site](https://breakeven-subnet.pages.dev), about ten seconds, no wallet.** Press "Play the list". Your browser runs Bittensor's real released code twice, once with a mistake hidden in it, and the page tips when the books are out. Change the list and play again, or switch to two real releases. Every result has its own link, so you can send it to somebody.

**On your machine** (Node 24 or newer):

```
npm install
npm run releases
npm run compare -- runtimes/v600.wasm runtimes/v601.wasm
npm run check
npm test
```

| Command | What you see |
|---|---|
| `npm run releases` | Downloads seven official releases and checks each against the Bittensor team's published fingerprint |
| `npm run compare -- old.wasm new.wasm` | The one page: whose money changes, by how much, the shortest list of actions that shows it, and whether the books balance. Exit code 2 means ask before signing |
| `npm run check` | Our last finished round, worked out again from the chain alone and compared with the vote our validator cast. Takes nothing from us and needs no key |
| `npm test` | Engine and subnet tests, including a whole round played on Bittensor's own code |
| `npm run site` | The site on your machine |

## What it found in Bittensor's own history

| Upgrade | Result |
|---|---|
| 507 to 508 | The books were out on 507 and exact on 508: the report shows the team's own fix of 16 December working |
| 600 to 601 | Books balance. Dave locks 9 coins, then borrows against 30 more: 600 allowed it, 601 refuses it, as the team had announced. The lists we started with missed this. A list from one of our miners on the test network found it. Two fees also differ, by 0.000275 and 0.00016625 TAO |
| 601 to 602 | Books balance, nobody's money changes |
| 602 to 603 | Books balance, nobody's money changes |

The full reports are in [evidence/releases](evidence/releases). A release goes live once 2 of 3 keyholders sign it. Over 11 recent releases the middle wait was 22 minutes ([measured on chain](evidence/releases/signing-window.txt)). Playing all 189 lists took under five minutes on a small laptop that was also running our validator and miners.

## How the subnet works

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

1. Miners lock up to 12 lists, 240 blocks long in all, on the Bittensor chain. A list is names, amounts and waits, never a program.
2. Every 90 minutes a public random number opens all entries at once, and picks which single instructions to break in copies of the real code.
3. Validators play every list on the real code and on the broken copies.
4. Up to 40 mistakes are hidden in a round, and the first 8 that somebody catches pay one eighth each. A mistake pays once, to the first list that catches it, and only if the public collection does not. A share nobody earned is burned.
5. Every sound list joins the collection once it is open. Sent again, by anybody, it earns nothing for what the collection already catches. `npm run compare` plays the whole collection on every new release, and names the miner behind each find.
6. When a release is waiting to be signed, the first lists to show more trouble in it than the collection does share up to half the round.
7. A list that breaks the code running today is never sent open. The miner locks in its fingerprint, tells the Bittensor team in private, and is paid half a round once a release has fixed it.

Miners run no server and open no port. Nobody, including us, knows the answers while entries are open.

## Why this needs Bittensor

- **Commitments and timelock encryption** hold the entries. The chain itself opens them, so no validator can peek and no miner can hold back.
- **Commit-reveal weights** stop validators copying each other's scores.
- **Burn through the owner key** means the subnet never pays for work nobody did.
- **The released chain code** is the thing being tested, byte for byte the version running on the network.

## Does knowing the chain pay?

We hid 240 bugs in Bittensor's real code and gave each side the same search budget and the same number of entries, all locked before the bugs were drawn.

| Side | Bugs caught |
|---|---|
| One general tool that knows nothing about Bittensor | 49 |
| The same tool, split into four copies | 48 |
| One tool given everything the four specialists know | 67 |
| Four specialists we wrote, each knowing one corner of the chain | 71 |

The specialists caught 22 that the general tool missed, and missed none that it caught. Copying a tool gains nothing; knowing something others don't is what earns. Method and full numbers: [evidence/contest-2](evidence/contest-2).

## Safe to run

- A list contains no code, and anything outside a small set of plain values is refused before the chain sees it.
- Lists are played by separate processes that can read no key, write no file and start no program. The program that decides the pay never runs a list.
- A list that breaks the real code stays on the miner's computer. The miner's program never sends it before a release has fixed it, only its fingerprint, and the validator leaves such a list out of every record it writes.

[THREAT_MODEL.md](THREAT_MODEL.md) names the test behind each of these.

## Who pays

Emissions pay miners to build the collection. Teams that ship upgrades that move money, on Bittensor or on any chain built with the same kit, pay for a private round against code they have not released yet.

## Where things are

| Folder | What it holds |
|---|---|
| `engine` | The private copy of the chain, the money rules, the comparison and the one-page report |
| `subnet` | Miner, validator, timelock, weights and the sandbox |
| `site` | The page that runs the engine in a browser |
| `corpus` | The public collection of lists |
| `evidence` | Saved reports, measurements and results |

Live on Bittensor's test network as **subnet 809**. Run a miner or validator: [subnet/README.md](subnet/README.md). Five-minute tour: [JUDGES.md](JUDGES.md). Licence: [MIT](LICENSE).
