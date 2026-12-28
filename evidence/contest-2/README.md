# Does knowing the chain pay?

Four sides, each with the same search budget (1,200 list runs) and the same 40 entries. All entries were locked before the hidden bugs were drawn. Rules are at the top of `lab/contest.ts` and were written before the runs. The specialists were written by us, from Bittensor's documentation and code; each knows one corner of the chain.

| Side | Bugs caught, of 239 |
|---|---|
| One general tool that knows nothing about Bittensor | 48 |
| The same tool, split into four copies | 47 |
| Four specialists | 70 |
| One tool given everything the four specialists know | 66 |

- Specialists caught 22 bugs the general tool missed. It caught none they missed. The chance of that between equal sides is below 1 in a million.
- Splitting one tool into four copies gained nothing.
- Four specialists against one tool with all their knowledge: 6 to 2, too close to call. What pays is knowledge, not the number of miners.
- Round 1, with 60 bugs, pointed the same way (19 to 15) but was too small to settle it.

The round was planned for 240 bugs. One is not scored: it makes the chain run so slowly that we stopped it after five hours. Counting it against the specialists changes no conclusion: 22 to 1. The reporting rule was written down before anyone looked (`RULE.md`).
