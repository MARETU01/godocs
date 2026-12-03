import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { engineAssets, quietPandoc } from './engine-assets.ts'

export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd(), 'GODOCS_').GODOCS_DEV_API_TARGET || 'http://127.0.0.1:9816'
  return {
    plugins: [react(), tailwindcss(), engineAssets(), quietPandoc()],
    worker: { format: 'es', plugins: () => [quietPandoc()] },
    server: {
      proxy: {
        '/api': { target, changeOrigin: false },
        '/office': { target, changeOrigin: false, ws: true },
      },
    },
  }
})
