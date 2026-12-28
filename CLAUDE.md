# Breakeven

2026 Bittensor Global Hackathon, Track 1. Deadline **2027-01-19 15:59 UTC**. When Bittensor changes the code that holds people's money, does the money still add up?

Read the matching section of `PRD.md` before changing behaviour, `THREAT_MODEL.md` before changing the subnet, and `site/DESIGN_SYSTEM.md` before changing the site.

## The rubric
| Points | Criterion | We answer with |
|---|---|---|
| 30 | Incentive mechanism | Locked entries, mistakes picked by a number nobody knows yet, one payment per mistake, burn for the rest. Every attack has a named test |
| 25 | Technical execution | Subnet 809 on the test network; the real released code in Node and in a browser; `npm run replay` |
| 15 | Market relevance | The one page for the people who sign releases; the report on 507 to 508 |
| 10 | Suitability for Bittensor | `evidence/contest-2`: knowing one corner of the chain is what earns |
| 10 | Scalability and economic sustainability | `evidence/scale`; private rounds |
| 10 | Go-to-market | `SUBMISSION.md` |

## Neighbours to credit
- The Bittensor team already runs `try_state` checks, tests upgrades on a copy of the main network, and has a randomised test for lending. Never say nobody checks.
- Security reviews and bug bounties look for the same kind of mistake once. We play a growing collection on every release.

## Verified facts
| Fact | Checked |
|---|---|
| Test network `wss://test.finney.opentensor.ai:443`, runtime 603, NetUID 809, 360 blocks between payouts, votes stay locked first | 2026-12-28 |
| Two of three keyholders sign a release; middle wait 22 minutes over 11 releases | 2026-12-28 |
| A place on the main network cost 219.7 TAO | 2026-12-28 |

## Rules
- Money is `bigint` in the chain's smallest unit. Never floats.
- A miner's list is data. It is never run as code, and the program that decides the pay never plays one.
- A list that breaks the real code never goes into an entry: only its seal does, and the team is told in private. The chain opens every entry, so never say an entry can be kept secret.
- No invented data. If a value cannot be read, say "unavailable".
- Never print or commit a key. Nothing here touches the main network.
- Every number in public words has a source in `evidence/` and a line in `evidence/claims.json`.
- Say that the validator and the miners on 809 are ours, wherever their results appear.

## Commands
`npm run ci:clean` (everything, from a fresh install) · `npm test` · `npm run evidence` · `npm run compare -- old.wasm new.wasm` · `npm run replay -- evidence/testnet/rounds/19571.json` · `npm run site`
