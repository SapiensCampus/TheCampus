import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// `npm run dev:local` (mode "emulator") sends /api to the functions emulator;
// plain `npm run dev` uses the live API.
const LIVE_API = 'https://asia-south1-sapienscampus-97b6a.cloudfunctions.net/api'
const LOCAL_API = 'http://127.0.0.1:5001/sapienscampus-97b6a/asia-south1/api'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      '/api': {
        target: loadEnv(mode, process.cwd()).VITE_EMULATORS ? LOCAL_API : LIVE_API,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '') || '/',
      },
    },
  },
}))
