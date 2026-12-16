import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Same paths as production (see vercel.json): the API and share pages belong to FastAPI.
const backend = 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/api': backend, '/r/': backend } },
  test: { environment: 'jsdom', globals: true },
})
