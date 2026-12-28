# Submission: 2026 Bittensor Global Hackathon, Track 1

## One line
When Bittensor changes the code that holds people's money, does the money still add up? Breakeven answers on one page, before the release is signed.

## Overview
Dave borrows 12 TAO, puts down 30 coins, and pays it back. With one wrong comparison in the new code, his 30 coins never return, and nobody notices until somebody tries exactly that.

Bittensor published 13 releases in the first four weeks of December 2026. Each goes live once two of three keyholders sign, and over 11 recent releases the middle wait was 22 minutes. Nobody can work out by hand, in that time, whose money the new code changes.

Breakeven plays the same money actions on the old release and the new one, on a private copy running Bittensor's real released code. It names everyone who ends up with a different amount, gives the shortest list of actions that shows it, and says whether the books balance.

The lists of actions come from miners on our subnet. They lock short lists on the chain. A public random number then opens every entry and hides single mistakes in copies of the real code. The first list to catch a mistake earns its share, and joins the collection that checks every new release.

## Test network
NetUID **809**, on `wss://test.finney.opentensor.ai:443`. The validator and the four miners running today are ours. Round records: [evidence/testnet](evidence/testnet).

## Against the criteria

| Criterion | Weight | Where to look |
|---|---|---|
| Incentive mechanism | 30 | Entries are locked until a random number arrives, and the same number hides the mistakes, so nobody knows the answers early, including us. Each mistake pays once. Unearned shares are burned. Half the mistakes go where the collection has never been, so there is always something new to earn. Every attack has a named test in [THREAT_MODEL.md](THREAT_MODEL.md) |
| Technical execution | 25 | Live on subnet 809. The chain itself opens entries and votes. The engine runs Bittensor's released code in Node and in a browser. A full round is rehearsed on the real v603 code in the tests |
| Market relevance | 15 | Every Bittensor release needs this answer before it is signed. The report on 507 to 508 shows the team's own December fix working |
| Suitability for Bittensor | 10 | Knowing the chain is what earns: with the same budget, four specialists we wrote caught 70 of 239 hidden mistakes and a general tool 48 ([evidence/contest-2](evidence/contest-2)). A subnet is a way to pay many people who each know one corner |
| Sustainability beyond emissions | 10 | Teams that ship upgrades that move money pay for a private round against code they have not released yet. Bittensor's chain is built with a kit many other chains use, so the engine carries over |
| Go-to-market | 10 | First users: the people who sign Bittensor releases, with one command and one page. Next: subnet owners whose coins those releases touch. Then other chains built with the same kit |

## Links
| What | Where |
|---|---|
| Code and setup | [README.md](README.md), [subnet/README.md](subnet/README.md) |
| Five-minute tour | [JUDGES.md](JUDGES.md) |
| Rebuild it from nothing | [REPRODUCE.md](REPRODUCE.md) |
