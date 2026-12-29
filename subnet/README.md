# Run a miner or a validator

You need Node 24 or newer and a hotkey file: `{ "phrase": "twelve words" }`. Use a fresh key that holds only what it needs. Register a miner from a wallet that does not own the subnet: Bittensor burns miner pay that would go to the subnet owner's own keys.

```
npm install
npm run releases
```

![One real round in five sheets: miners lock their lists, a public number opens them, the same number hides 40 mistakes, validators play every list, and the first list to catch a mistake is paid](../docs/images/round.png)

**Miner.** Write lists by hand, let the search find some, or both.

```
npm run miner -- --net 809 --key hotkey.json --lists my-lists.json
npm run miner -- --net 809 --key hotkey.json --lists my-lists.json --search 600 --about Stake
```

A list looks like this. Amounts are in billionths of a coin. An entry holds up to 12 lists, and all of them together may be 240 blocks long: one for each action, one for each block waited. What earns is finding more with less.

```json
[["Dave", "lending.openLong", 2, 12000000000, 30000000000, "@Dave_hk"], ["wait", 8], ["Dave", "lending.closeLong", 2], ["wait", 7]]
```

**If your list breaks the code running today,** the miner's program does not send it. It keeps the list in a private file (in the `private` folder), says so on the screen, and puts only a fingerprint in your next entry. Nothing is paid until an official release fixes the mistake, so tell the Bittensor team in private: their [GitHub repository](https://github.com/RaoFoundation/subtensor/security/advisories/new) takes private reports. After the first release that fixes it, the program opens the list by itself and it earns half of that round, once. The seal has to be older than that release's code. Never put such a list in an entry yourself: the chain shows every entry to everybody, and it earns nothing there.

**Validator.** One command; it plays every closed round and votes. On its first start it takes the collection that ships with this code and brings it up to date from the chain's history, so give it a few minutes.

```
npm run validator -- --net 809 --key hotkey.json
```

Replaying uses as many processes as the computer has spare cores and memory for; `--players 4` sets the number. The scores do not depend on it.

**Check our vote.** No key needed. Reads a finished round's entries and vote from the chain, plays the round on your computer, and compares the two. It starts from the copy of the collection that ships with this code. With `--from-start` it uses only the lists the subnet began with and rebuilds the rest from the chain, which takes longer; the [public record](https://github.com/egbujor-emmanuel/breakeven/blob/record/rounds.jsonl) is made that way. The chain opens a vote up to two and a half hours after its round closes, so without `--round` it takes the newest round that can be checked.

```
npm run check
npm run check -- --round 19574
npm run check -- --from-start
```

**Replay.** No key needed. Works a finished round out again from its public record and compares.

```
npm run replay -- evidence/testnet/rounds/19571.json
npm run replay -- evidence/testnet/rounds/19571.json --chain
```

`--chain` also reads the entries again from the chain itself, so the record cannot have been made up.

**Collection.** No key needed. Rebuilds the public collection from the chain and prints its fingerprint after every round. Two people who run this get the same one.

```
npm run collection -- --net 809
```

**Watch.** No key needed. Compares a release that is waiting to be signed with the code running now.

```
npm run watch
```
