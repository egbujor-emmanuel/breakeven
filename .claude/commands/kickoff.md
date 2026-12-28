Read `CLAUDE.md` and `PRD.md`. Then, from the repository root:

1. `npm install` and `npm run releases`. All seven releases must match the published fingerprints.
2. `npm test` and `npm run evidence`. Stop and report if anything fails.
3. `npm run compare -- runtimes/v507.wasm runtimes/v508.wasm` and check it against `evidence/releases/v507-v508.txt`.
4. Say what works, what does not, and the next unfinished item in `PRD.md`.
