import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { engineAssets, quietPandoc } from './engine-assets'

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), engineAssets(process.env.GODOCS_EXPERIMENTAL_PANDOC === '1'), quietPandoc()],
  worker: { format: 'es', plugins: () => [quietPandoc()] },
  server: {
    proxy: {
      '/api': { target: loadEnv(mode, process.cwd(), 'GODOCS_').GODOCS_DEV_API_TARGET || 'http://127.0.0.1:9816', changeOrigin: false },
    },
  },
}))
