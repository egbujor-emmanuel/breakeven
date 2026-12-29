# Round records

One file for each round of subnet 809, written by our validator right after it voted. `npm run replay -- evidence/testnet/rounds/<round>.json` works a round out again; `--chain` also compares it with the chain.

The four miners and the validator are ours.

- `paid`, `already` and `missed` hold every mistake the round hid: caught first by a miner, caught by a miner but also by the public collection, and caught by nobody. Totals in the README are the lengths of these three.
- `hidden` counted only `paid` and `missed` up to round 19576. Since 19577 it counts all three.
- Totals start at round 19574, the first one scored under all of today's pay rules. In rounds 19571 to 19573 our validator still held a smaller collection (26, 30 and 62 lists), because lists joined it by an older rule. Their records hold the collection as it was, so `npm run replay` gives the same result as the vote. `npm run check` uses today's rule and gives another: round 19571 paid 5 mistakes and would pay 1 today.
- Rounds before 19571 used an earlier, shorter form and other limits. They are kept as they were and are in no total.
- `before` names the release that ran when the round opened, if a new one went live during it.
