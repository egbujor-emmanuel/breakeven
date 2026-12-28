# Threat model

Every line names the test that proves it. Run them all with `npm test`.

## Attacks on the scoring

| Attack | What stops it | Test |
|---|---|---|
| Copy another miner's entry | Entries are locked to a random number that does not exist yet, and each box names its author | `Bittensor's own v603 code keeps the entry shut, then opens it when the number arrives`; `a real round: honest miners are paid, junk is void, a late copy earns nothing` |
| Resend old public lists, also ones that were never paid | Every sound list joins the collection as soon as its round is open, and a mistake the collection already catches pays nothing | `every sound list the chain opened joins the collection, with the miner it came from`; `resending old public lists earns nothing`; `only the part the public collection misses is paid` |
| One person, many identities | Each mistake pays once, so sending the same lists twice earns nothing. Another identity only buys room for 240 more blocks of new lists, at the price of another place on the subnet | `splitting one entry over many identities earns no more than sending it once` |
| Learn the hidden mistakes early | The drand number that opens entries also picks them; only numbers signed by drand count | `the order visits every place once and depends only on the random number`; `only numbers signed by drand count` |
| Owner pays itself | The chain burns all miner pay that would go to any key the owner's wallet holds, however many keys it registers | `coins reach a miner with its own wallet; a miner run from the owner's wallet gets nothing`; `what nobody earned goes to the owner key and is burned`; `an owner who also mines cannot pay itself` |
| A validator with its own version of the collection | Nobody hands the collection out. Each validator works it out from the chain's own history, and the public record of a round carries its fingerprint | `next round: a validator that was here all along and one that is new agree, and somebody else's list earns nothing`; `a record that differs from the chain is noticed` |
| Take somebody else's sealed find, or seal one after reading the fix | The miner's name is part of the seal, and it must be older than the fixed code. Every validator checks that the list broke the old code and no longer breaks the new | `nobody else can take a find, and nobody can seal one after reading the fix`; `the miner who sealed a find before the fix is paid for it once` |
| Get paid for a release whose books drift by themselves | Only more than that drift counts | `a release whose books drift by themselves does not turn every list into a find` |
| Leave nothing to earn as the collection grows | Half the mistakes go where the collection has never been | `half the bugs go where the public collection has never been` |

## Attacks on the people running it

| Attack | What stops it | Test |
|---|---|---|
| A list that carries code | Only names, whole numbers, waits and plain data are accepted | `accepts an ordinary list and the chain runs it` and the refusals beside it in `engine/test/list.test.ts` |
| A break-out from the player | The referee that decides the pay never runs a list. Each player is a separate process that can read the code it runs and nothing else, not even the folder of sealed findings, with an empty environment, no writing and no child processes | `a player that has been taken over can read no key, write nothing and start nothing` |
| Reading the key out of the validator's memory through Node's debugger | A player loses the calls that reach other programs before it reads anything (`subnet/src/lockdown.ts`). The validator and the miner refuse to start unless their debugger is off | `a player that has been taken over can read no key, write nothing and start nothing`; `no other program can switch on the debugger of a running validator or miner` |
| A published list aimed at a keyholder who runs the comparison | `npm run compare` plays every list inside the same locked-down players | `a player that has been taken over can read no key, write nothing and start nothing` |
| A published list aimed at the miners who search from the collection | The search runs in a player too, away from the miner's key | `the search for new lists runs in a player too, so strangers' lists never play next to a miner's key` |
| An entry built to crash whoever reads it, so that nobody gets paid | Lists nested too deep are refused before anything else reads them, however the brackets are hidden. An entry that cannot be handed to a player is void. A player that dies is replaced, and an entry that kills two players in a row is void; everybody else is scored as usual | `refuses thousands of lists inside lists`; `refuses thousands of lists hidden behind brackets inside a word`; `an entry that cannot be handed over is void, and everybody else is still scored`; `an entry that kills the player is void, and everybody else is still scored` |
| A list that never ends | Work is counted in loop turns, so every machine stops at the same point; the process also has a time limit | `a copy that needs far more work than the real code is stopped and counts as caught`; `a player that never finishes is stopped` |
| A hidden mistake that sends the chain in circles, by bad luck or because a miner aimed for it | Every copy the validator plays has the same loop limit as the real code, so it stops within seconds and counts as caught | `a hidden mistake that sends the chain in circles is stopped and counts as caught` |
| Entries so long that validators fall behind | An entry holds 240 blocks of actions and waits in all; lists past that are void. The collection holds 200 lists, the ones that together reach the most | `an entry gets a fixed amount of a validator's time: lists past the budget are void, whatever else they contain`; `a full collection keeps the lists that together reach the most, then the newest` |
| A validator that was offline judges a round differently from the others | Every validator reads the chain at the same block, a fixed time after the close, and plays the code that ran then, not what is there now | `what is sent after the close changes nothing: a late entry is void, and the next entries do not hide this one`; `next round: a validator that was here all along and one that is new agree, and somebody else's list earns nothing` |
| A tampered release file | Downloads must match the Bittensor team's published fingerprint | `a release that does not match its fingerprint is never saved` |

## A list that breaks the real code

It is a finding, not an entry. The chain opens every entry to everybody, so such a list must not be in one.

| Danger | What stops it | Test |
|---|---|---|
| The miner's program sends it by mistake | It recognises the list first, keeps it in a private file, and sends only a seal | `the miner's program sends the seal first, and the list only after a release has fixed it` |
| Sending it open pays better than telling the team | Sent open it earns nothing. Sealed, it earns half a round, and only after the team has fixed it | `a proven find earns half the round, and seals and openings are never played or kept as lists` |
| Our own records repeat it | The validator leaves it out of everything it writes | `a proven find earns half the round, and seals and openings are never played or kept as lists` |
