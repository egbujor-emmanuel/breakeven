# Run a miner or a validator

You need Node 24 or newer and a hotkey file: `{ "phrase": "twelve words" }`. Use a fresh key that holds only what it needs. Register a miner from a wallet that does not own the subnet: Bittensor burns miner pay that would go to the subnet owner's own keys.

```
npm install
npm run releases
```

**Miner.** Write lists by hand, let the search find some, or both.

```
node subnet/src/main.ts miner --net 809 --key hotkey.json --lists my-lists.json
node subnet/src/main.ts miner --net 809 --key hotkey.json --lists my-lists.json --search 600 --about Stake
```

A list looks like this. Amounts are in billionths of a coin. An entry holds up to 12 lists, and all of them together may be 240 blocks long: one for each action, one for each block waited. What earns is finding more with less.

```json
[["Dave", "lending.openLong", 2, 12000000000, 30000000000, "@Dave_hk"], ["wait", 8], ["Dave", "lending.closeLong", 2], ["wait", 7]]
```

**Validator.** One command; it plays every closed round and votes.

```
node subnet/src/main.ts validator --net 809 --key hotkey.json
```

Replaying uses as many processes as the computer has spare cores and memory for; `--players 4` sets the number. The scores do not depend on it.

**Replay.** No key needed. Works a finished round out again from its public record and compares.

```
npm run replay -- evidence/testnet/rounds/19571.json
```

**Watch.** No key needed. Compares a release that is waiting to be signed with the code running now.

```
node subnet/src/main.ts watch
```
