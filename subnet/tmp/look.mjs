import { ApiPromise, HttpProvider, WsProvider } from '@polkadot/api'
const api = await ApiPromise.create({ provider: new WsProvider('wss://test.finney.opentensor.ai:443', 5000), noInitWarn: true, throwOnConnect: true })
const q = api.query
console.log('spec', api.runtimeVersion.specVersion.toNumber(), 'block', (await api.rpc.chain.getHeader()).number.toNumber())
console.log('commitments', Object.keys(q.commitments).join(' '), '| calls', Object.keys(api.tx.commitments).join(' '))
console.log('drand', Object.keys(q.drand).join(' ')); console.log('last', String(await q.drand.lastStoredRound()), 'oldest', String(await q.drand.oldestStoredRound?.()))
const l = await q.drand.lastStoredRound(); console.log('pulse', JSON.stringify(await q.drand.pulses(l)).slice(0, 300)); console.log('now round', Math.floor((Date.now() / 1000 - 1692803367) / 3))
console.log('space', String(await q.commitments.maxSpace())); for (const [k, v] of Object.entries(api.consts.commitments)) console.log(k, String(v))
console.log('cost', String(await q.subtensorModule.networkLastLockCost?.()), 'nets', String(await q.subtensorModule.totalNetworks()))
const rv = await q.commitments.revealedCommitments.entriesPaged({ pageSize: 20, args: [] }); console.log('revealed examples', rv.slice(0, 4).map(([k, v]) => k.args.map(String).join('/') + ' ' + JSON.stringify(v).slice(0, 160)))
await api.disconnect()
