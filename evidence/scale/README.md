# How long a round takes with more miners

Measured 28 December 2026 with `node lab/scale.ts 4x3 12x3 4x1`, on real entries from rounds 19567, 19568 and 19570, against the 25 lists the collection held then. Up to 40 hidden mistakes, the first 8 caught are paid.

```
Intel(R) Core(TM) i5-4200U CPU @ 1.60GHz, 4 cores
4 miners, 3 players: 333 s, 5 caught of 30 hidden
12 miners, 3 players: 519 s, 4 caught of 31 hidden
4 miners, 1 players: 428 s, 5 caught of 30 hidden
```

- Eight more miners added 186 seconds, about 23 seconds each. Much of the rest is replaying the collection, which does not grow with the number of miners and is capped at 200 lists.
- At that rate the 3,000 seconds a validator allows itself hold more than 100 miners on this laptop. A round lasts 5,400 seconds.
- Three players instead of one saved 95 seconds here. This processor has two physical cores.
