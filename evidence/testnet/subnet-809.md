# Subnet 809 on the Bittensor test network

Opened 28 December 2026 at block 8759674. Read back from the chain at block 8759689, chain version 603:

| | |
|---|---|
| Owner | `5Et8673Bo3kYwtu1Gy8uCHwWQr2jxmZDVfhCKib6fzmCfzd3` |
| Validator, and the key that burns what nobody earned | `5DnrRbQhfgiWTwJaCV1H6RL74UDWuRp9uEdsxRE3TuViMk3o` |
| Miners | `5DqsbayoMrLz8AUszzAeJPWA9eQVMDbzowj3hCEF32taHhsq`, `5HYGojDLtBXs6DS3NmAghFcrDeX3ht2nntEfTXA8N9ioBGZp`, `5CcYGRsQ9CzLKm1h3caNSjtRg2Yd7FsAcBb9D3oLkAkwaKGo`, `5EvBkEp24q8fjUoznwSJ9Pfrj3uqzfSaMHAsXjQ2GBgMr1M1` |
| Locked votes | on |

All five keys are ours. The first round with entries is 19567.

## Round 19567, the first with entries

- 4 miners, 48 lists, all opened by the chain itself in block 8760080. None void.
- 8 mistakes hidden. 3 caught, by 3 different miners, each voted one eighth. 5 missed, so five eighths go to the key that burns.
- The vote is locked on the chain since block 8760121 and opens at block 8760305.
- Full record, with every list and the random number that chose the mistakes: `rounds/19567.json`.
- The chain opened the vote by itself. Read back at block 8760313: burn 65535, miners 1, 3 and 4 with 13107 each. Exactly what the validator locked.

## Round 19568

- 4 miners, 48 lists, all opened by the chain in block 8760530. None void.
- 8 mistakes hidden. 2 caught, by miners 2 and 3, each voted one eighth. 6 missed, so six eighths go to the key that burns.
- The vote is locked and opens at block 8760665. Full record: `rounds/19568.json`.

## First payout, block 8760665, and what it taught us

- The chain worked out the shares from round 19567 exactly: burn 40959, miners 1, 3 and 4 with 8191 each.
- No coins reached the miners. We had registered them from the subnet owner's wallet, and Bittensor burns miner pay that would go to any key the owner holds. All 147.6 coins were burned.
- That rule protects every miner from an owner who mines their own subnet. We reproduced it on a private copy of v603 and keep it as a test: `coins reach a miner with its own wallet; a miner run from the owner's wallet gets nothing`.
- The miners now join from their own wallet, `5HHRY5e6wmKJvXyojXBNbL5sefZA8UfhRybgKXy4w7YBb1bo`, as keys 5 to 8. Keys 1 to 4 are no longer used.

## Round 19569, never scored

- 4 miners sent much longer lists than before, and one processor core could not replay them within the time limit. Nobody was paid, and the old vote stood.
- Two changes came out of it: an entry now holds at most 240 blocks of actions and waits, and several processes share the replaying.

## Round 19570, the first under those rules

- 4 miners, all opened by the chain. Their lists were made before the limit, so 27 of the 48 did not fit and were left out.
- 8 mistakes hidden, 1 caught. Scored and voted 2 minutes and 49 seconds after the entries were read. Full record: `rounds/19570.json`.
- From the next round on, up to 40 mistakes are hidden and the first 8 caught are paid.

## Round 19571, the first with up to 40 mistakes

- 4 miners, 32 lists, all opened by the chain. None void.
- 40 mistakes tried: 10 were already caught by the public collection, 30 were new. 5 of the 30 were caught, four by miner 8 and one by miner 7. The first 8 caught are paid, so three shares go to the key that burns.
- Scored and voted 3 minutes after the entries were read. The vote is locked and opens at block 8762105. Full record: `rounds/19571.json`.
- We played the round again from that record alone. The same 5 mistakes were caught by the same miners, the same 35 paid nobody, and the vote came out the same. Anyone can do it: `npm run replay -- evidence/testnet/rounds/19571.json`, about five minutes.

## First coins to a miner, block 8762105

- Read back at block 8762119. The chain gave miner 5 its one eighth for round 19570: incentive 8191 of 65534, 18.4498 subnet coins. The balance of that key went from 0 to 18.44985664. The other seven eighths were burned.
- In the same block the chain opened the vote for round 19571 by itself: miner 8 with 65535, miner 7 with 16384 and the burn with 49151. That is 4 to 1 to 3, exactly what the round found.
- Miner 5 is ours, like every key on the subnet today.

## The copying test, and the rule it changed

- After a round, every entry can be read by anybody. We played somebody with no tool of their own, sending 12 lists that round 19570 had opened. Alone in round 19571 they would have caught 7 of 29 mistakes and been paid.
- Until then only lists that had earned joined the collection. From round 19572 on every sound list joins once its round is open, so what the collection catches pays nobody. The test: `next round: a validator that was here all along and one that is new agree, and somebody else's list earns nothing`.
- Under that rule, with every list opened before it already known, round 19571 would have paid 1 share and not 5. Later rounds will show smaller numbers than the ones above.

## Rounds 19572 and 19573, the first under that rule

- Round 19572: 4 miners, 34 lists. 28 new mistakes tried, 4 caught: two by miner 6 and two by miner 5. Full record: `rounds/19572.json`.
- Round 19573: 4 miners, 20 lists. 30 new mistakes tried, 4 caught: two by miner 6 and two by miner 8. Full record: `rounds/19573.json`.
- In both, four of the eight shares went to the key that burns.

## All four miners paid, block 8762881

Read back from the chain on 28 December 2026: miner 5 holds 55.35 subnet coins, miner 6 holds 36.90, miner 7 holds 18.45 and miner 8 holds 73.80. All four are ours.

## Rounds 19574 to 19577

| Round | Lists | Mistakes hidden | Paid | Paid nobody |
|---|---|---|---|---|
| 19574 | 10 | 40 | 2, to miners 6 and 7 | 38 |
| 19575 | 11 | 40 | 2, both to miner 8 | 38 |
| 19576 | 3 | 40 | 2, both to miner 8 | 38 |
| 19577 | 4 | 40 | 2, to miners 6 and 7 | 38: in 11 a miner's list caught what the collection already catches, 27 were caught by no miner |

- The chain took every vote.
- The collection reached its limit of 200 lists. Playing all of it against mistakes no miner had caught made round 19576 take 31 minutes to score. From round 19577 on the miners' few lists are played first, and the collection only when one of them catches something. A mistake still pays only if a miner catches it and the collection does not, so nobody's pay changes: round 19576, worked out again the new way, gives the same payments and the same vote. Round 19577 took 11 minutes on one processor core, beside the four miners.

## What the miners hold at block 8764664

Read back from the chain on 29 December 2026: miner 5 holds 92.25 subnet coins, miner 6 holds 129.15, miner 7 holds 36.90 and miner 8 holds 184.50. All four are ours.
