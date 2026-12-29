# Five minutes

The first four steps need only a browser. For the rest, have Node 24 and run `npm install` and `npm run releases` first (about 100 MB).

| Time | Do this | What it shows |
|---|---|---|
| 0:00 | Open [the site](https://breakeven-subnet.pages.dev) and press "Play the list" | About 30 coins vanish, and the letter V rises by that amount. That is Bittensor's real code with one instruction changed |
| 0:45 | Change an amount or a person and play again | It is your list, running in your browser, not a recording |
| 1:15 | Switch to "Releases 507 and 508" and play | A real fix by the Bittensor team, visible in the books |
| 2:00 | Scroll to "For the people who sign releases" | The page a keyholder reads before signing: the two releases side by side, with the changed digits marked |
| 3:00 | `npm run compare -- runtimes/v600.wasm runtimes/v601.wasm` | The same answer on your machine, with the miner behind each find. A few minutes; it shows its progress |
| 3:30 | `npm run replay -- evidence/testnet/rounds/19579.json`, and leave it running | A real round from our subnet, scored again on your machine. After about five minutes: the same mistakes, the same miners, the same vote |
| 4:00 | Open [THREAT_MODEL.md](THREAT_MODEL.md) and run any named test | Each attack on the subnet, and the test that refuses it |
