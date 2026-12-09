import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import assistantPlugin from './server/assistant.js'
import visionPlugin from './server/vision.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), assistantPlugin(env), visionPlugin(env)],
  }
})
