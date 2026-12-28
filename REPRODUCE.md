# Reproduce it

Node 24 or newer, about 100 MB of downloads, no keys and no wallet.

```
git clone <this repository> breakeven
cd breakeven
npm install
npm run releases
npm test
npm run evidence
npm run compare -- runtimes/v507.wasm runtimes/v508.wasm
```

| Step | You should see |
|---|---|
| `npm run releases` | Seven releases, each checked against the Bittensor team's fingerprint |
| `npm test` | 0 failures in `engine` and in `subnet`, in about four minutes on a small laptop |
| `npm run evidence` | `ok` beside every public number |
| `npm run compare` | The same text as [evidence/releases/v507-v508.txt](evidence/releases/v507-v508.txt), apart from the seconds |

Last done from an empty folder on 28 December 2026.
