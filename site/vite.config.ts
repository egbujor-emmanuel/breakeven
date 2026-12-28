import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  // One copy of the chain library, or its type checks stop recognising each other's objects.
  resolve: { dedupe: ['@polkadot/types', '@polkadot/util', '@polkadot/util-crypto', '@polkadot/keyring', '@polkadot/wasm-crypto'], },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  server: { fs: { allow: ['..'] } },
})
