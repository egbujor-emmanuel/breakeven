# Run a miner or a validator

You need Node 24 or newer and a hotkey file: `{ "phrase": "twelve words" }`. Use a fresh key that holds only what it needs.

```
npm install
npm run releases
```

**Miner.** Write lists by hand, let the search find some, or both.

```
node subnet/src/main.ts miner --net <subnet> --key hotkey.json --lists my-lists.json
node subnet/src/main.ts miner --net <subnet> --key hotkey.json --lists my-lists.json --search 600 --about Stake
```

A list looks like this. Amounts are in billionths of a coin.

```json
[["Dave", "lending.openLong", 2, 12000000000, 30000000000, "@Dave_hk"], ["wait", 8], ["Dave", "lending.closeLong", 2], ["wait", 7]]
```

**Validator.** One command; it plays every closed round and votes.

```
node subnet/src/main.ts validator --net <subnet> --key hotkey.json
```

**Watch.** No key needed. Compares a release that is waiting to be signed with the code running now.

```
node subnet/src/main.ts watch
```
