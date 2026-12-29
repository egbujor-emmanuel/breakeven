# Round records

One file for each round of subnet 809, written by our validator right after it voted. `npm run replay -- evidence/testnet/rounds/<round>.json` works a round out again; `--chain` also compares it with the chain.

The four miners and the validator are ours.

- `paid`, `already` and `missed` hold every mistake the round hid: caught first by a miner, caught by a miner but also by the public collection, and caught by nobody. Totals in the README are the lengths of these three.
- `hidden` counted only `paid` and `missed` up to round 19576. Since 19577 it counts all three.
- Rounds before 19571 used an earlier, shorter form and other limits. They are kept as they were and are in no total.
- `before` names the release that ran when the round opened, if a new one went live during it.
