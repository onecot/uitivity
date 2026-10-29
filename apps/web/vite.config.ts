import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      // Real API; MSW intercepts before this in dev when VITE_USE_MOCK=true.
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
})
