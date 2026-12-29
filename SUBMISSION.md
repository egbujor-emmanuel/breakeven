# Submission: 2026 Bittensor Global Hackathon, Track 1

## One line
When Bittensor changes the code that holds people's money, does the money still add up? Breakeven answers on one page, before the release is signed.

## Overview
Dave borrows 12 TAO, puts down 30 coins, and pays it back. With one wrong comparison in the new code, his 30 coins never return, and nobody notices until somebody tries exactly that.

Bittensor published 13 releases in the first four weeks of December 2026. Each goes live once two of three keyholders sign, and over 11 recent releases the middle wait was 22 minutes (a twelfth, v500, was replaced before it was signed). Nobody can work out by hand, in that time, whose money the new code changes.

Breakeven plays the same money actions on the old release and the new one, on a private copy running Bittensor's real released code. It names everyone who ends up with a different amount, gives the shortest list of actions that shows it, and says whether the books balance.

The lists of actions come from miners on our subnet. They lock short lists on the chain. A public random number then opens every entry and hides single mistakes in copies of the real code. The first list to catch a mistake earns its share, and every list joins the collection that checks each new release.

## Test network
NetUID **809**, on `wss://test.finney.opentensor.ai:443`. The validator and the four miners running today are ours. Round records: [evidence/testnet](evidence/testnet). GitHub's computers work our rounds out again from what is on the chain, starting from the lists the subnet began with, and compare them with our vote: [public record](https://github.com/egbujor-emmanuel/breakeven/blob/record/rounds.jsonl).

## Against the criteria

| Criterion | Weight | Where to look |
|---|---|---|
| Incentive mechanism | 30 | Entries are locked until a random number arrives, and the same number hides the mistakes, so nobody knows the answers early, including us. Each mistake pays once. Unearned shares are burned. Half the mistakes go where the collection has never been, so there is always something new to earn. A miner who finds a real break is paid half a round by the first official release that fixes it, and nothing before that, so the way to earn is to tell the Bittensor team in private. Every attack has a named test in [THREAT_MODEL.md](THREAT_MODEL.md) |
| Technical execution | 25 | Live on subnet 809. The chain itself opens entries and votes. Any validator can work the whole collection out from the chain and gets the same one. The engine runs Bittensor's released code in Node and in a browser. A full round is rehearsed on the real v603 code in the tests |
| Market relevance | 15 | Every Bittensor release needs this answer before it is signed. The report on 507 to 508 shows the team's own December fix working. On 600 to 601, lists sent by miners on our subnet found that release's main money change, a loan that used to be allowed and is now refused; the lists we started with had missed it ([report](evidence/releases/v600-v601.txt)). The team had announced that change, and the miners are ours |
| Suitability for Bittensor | 10 | Knowing the chain is what earns: with the same budget, four specialists we wrote caught 71 of 240 hidden mistakes and a general tool 49 ([evidence/contest-2](evidence/contest-2)). The one tool that came close, 67, had to be told everything the specialists know. On the live subnet, 43 of the 120 mistakes caught since round 19574 were caught only because miners kept sending lists; the 20 we began with miss them ([evidence/added](evidence/added/result.txt)). A subnet is a way to pay many people who each know one corner |
| Scalability and economic sustainability | 10 | Every entry has the same size limit, so each extra miner costs a validator about 35 seconds a round on a small laptop from 2013, which leaves room for about 80 miners there and more on a better computer ([measured](evidence/scale/README.md)). Customers pay for private rounds; see below |
| Go-to-market | 10 | See below |

## Go-to-market

**Who needs it first.** The people who sign Bittensor releases. They get the page free for every release, because that is what proves the subnet works. The way in is the release itself: the report is ready minutes after a release is published, and the collection of lists is open for the Bittensor team to add to their own tests.

**Who pays.** Teams that run their own chain and ship upgrades that move money. They already pay for this kind of check. In late 2025 Acurast paid for a review of 10,500 lines that found 1 critical and 5 high-severity problems, and Hydration paid two bug bounties. A shared fund that covered part of those costs has since closed ([sources](evidence/market/README.md)). None of them is our customer yet.

**What they buy.** A private round. The team hands over the release it has not published. Miners' lists are played on it, and the team gets the page and the shortest list of actions behind every difference. A review looks at code once; a private round can run on every release.

**What it costs.** The first private round for a team is free, in exchange for a public page about it. After that our opening price is 1,500 US dollars a release. It is a price to test, not one anybody has paid yet.

**Where the money goes.** Half of each payment buys the subnet's own coin and burns it, so paying customers support what miners earn. The other half pays for running the service.

| When | What |
|---|---|
| Now | Subnet 809 on the test network, with our own validator and four miners |
| Right after the event | Open the test network to outside miners and validators. Publish the page for every Bittensor release |
| Next | Offer the collection to the Bittensor team, and run a first private round for another chain |
| Main network | A place cost 219.7 TAO on 28 December 2026. We would raise it with Bitstarter, and move once outside miners have earned on the test network |

## Links
| What | Where |
|---|---|
| Site | https://breakeven-subnet.pages.dev |
| Demo film | https://github.com/egbujor-emmanuel/breakeven/releases/tag/film |
| Code | https://github.com/egbujor-emmanuel/breakeven |
| Code and setup | [README.md](README.md), [subnet/README.md](subnet/README.md) |
| Five-minute tour | [JUDGES.md](JUDGES.md) |
| A correction we sent to Bittensor's guides | https://github.com/RaoFoundation/subtensor/pull/3603 |
| Work out a finished round again yourself | `npm run replay`, in [subnet/README.md](subnet/README.md) |
| Pitch deck | [deck/breakeven.pdf](deck/breakeven.pdf) |
| Rebuild it from nothing | [REPRODUCE.md](REPRODUCE.md) |
