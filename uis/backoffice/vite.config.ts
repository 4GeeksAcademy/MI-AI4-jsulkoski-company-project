import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const target = process.env.API_INTERNAL_URL || 'http://127.0.0.1:8000'
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3001,
    strictPort: true,
    proxy: Object.fromEntries(['/api', '/auth', '/users', '/profiles', '/applications'].map(path => [path, { target, changeOrigin: true }])),
  },
})
