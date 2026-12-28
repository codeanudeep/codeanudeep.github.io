import { defineConfig } from 'vite'
import cases from './scripts/cases.data.mjs'

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 800,
    rollupOptions: { input: ['index.html', 'work.html', ...cases.map((c) => `${c.page}.html`)] },
  },
  server: { port: 5180, strictPort: true },
  preview: { port: 4180, strictPort: true },
})
