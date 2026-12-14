import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base keeps the built site portable (root domain, GitHub Pages subpath, object storage).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
})
