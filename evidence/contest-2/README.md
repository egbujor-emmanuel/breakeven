# Does knowing the chain pay?

Four sides, each with the same search budget (1,200 list runs) and the same 40 entries. All entries were locked before the hidden bugs were drawn. Rules are at the top of `lab/contest.ts` and were written before the runs. The specialists were written by us, from Bittensor's documentation and code; each knows one corner of the chain.

| Side | Bugs caught, of 240 |
|---|---|
| One general tool that knows nothing about Bittensor | 49 |
| The same tool, split into four copies | 48 |
| Four specialists | 71 |
| One tool given everything the four specialists know | 67 |

- Specialists caught 22 bugs the general tool missed. It caught none they missed. The chance of that between equal sides is below 1 in a million.
- Splitting one tool into four copies gained nothing.
- Four specialists against one tool with all their knowledge: 6 to 2, too close to call. What pays is knowledge, not the number of miners.
- Round 1, with 60 bugs, pointed the same way (19 to 15) but was too small to settle it.

One bug makes the chain run in an endless loop. It could not be scored on 28 December, so the first count covered 239 and the rule for that was written down before anyone looked (`RULE.md`). Hidden mistakes now get the same loop limit as everything else, the endless one is noticed in seconds, and all four sides caught it. As the rule says, the full 240 replace the first count. The other 239 were scored before the limit existed; it could only have added catches to them.
