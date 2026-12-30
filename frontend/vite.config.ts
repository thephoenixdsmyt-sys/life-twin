import {defineConfig} from 'vite'
export default defineConfig({
  base: process.env.PAGES_BASE || '/',
  optimizeDeps: { include: ['quickjs-emscripten', 'sql.js'] },
  worker: { format: 'es' },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
})
