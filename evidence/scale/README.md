# How long a round takes with more miners

Measured 29 December 2026 with `node lab/scale.ts 4x3 12x3`, on real entries from rounds 19567, 19568 and 19570, against a full collection of 200 lists. Up to 40 mistakes are hidden, and the first 8 caught are paid.

```
Intel(R) Core(TM) i5-4200U CPU @ 1.60GHz, 4 cores
4 miners, 3 players: 256 s, 0 caught of 40 hidden
12 miners, 3 players: 535 s, 0 caught of 40 hidden
```

- Nothing counts as caught here because the collection already holds these old lists. That is the slowest case: every mistake is played against everything.
- Eight more miners added 279 seconds, about 35 seconds each.
- At that rate the 3,000 seconds a validator allows itself hold about 80 miners on this laptop from 2013, which has two real cores. A round lasts 5,400 seconds. Lists are played side by side, so a computer with more cores holds more.
- If more entries come than a validator can play, the earliest are scored and paid as usual, and the rest are void.
