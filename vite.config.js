import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import assistantPlugin from './server/assistant.js'
import visionPlugin from './server/vision.js'

const API_PROXY_PATHS = [
  '/api/health',
  '/api/openapi',
  '/api/auth',
  '/api/me',
  '/api/users',
  '/api/chats',
  '/api/notifications',
  '/api/events',
  '/api/media',
]

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_API_TARGET || `http://localhost:${env.PORT || 3001}`
  const proxy = Object.fromEntries(
    API_PROXY_PATHS.map((p) => [p, { target: apiTarget, changeOrigin: true }]),
  )
  proxy['/ws'] = { target: apiTarget.replace(/^http/, 'ws'), ws: true, changeOrigin: true }

  return {
    plugins: [react(), assistantPlugin(env), visionPlugin(env)],
    server: {
      proxy,
    },
  }
})
