import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import visionPlugin from './server/vision.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_API_URL || 'http://localhost:4000'
  return {
    plugins: [react(), visionPlugin(env)],
    server: {
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
