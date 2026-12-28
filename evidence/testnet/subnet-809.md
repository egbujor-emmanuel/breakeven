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
- The miners now join from their own wallet.
