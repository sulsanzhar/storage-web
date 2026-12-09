import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cookieParser from 'cookie-parser'
import { config } from './config.js'
import { checkDbHealth } from './db/pool.js'
import { errorHandler, notFoundHandler } from './lib/errors.js'
import { attachSession } from './middleware/auth.js'
import authRouter from './routes/auth.js'
import meRouter from './routes/me.js'
import usersRouter from './routes/users.js'
import chatsRouter from './routes/chats.js'
import notificationsRouter, { notificationSettingsRouter } from './routes/notifications.js'
import eventsRouter from './routes/events.js'
import mediaRouter from './routes/media.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OPENAPI_PATH = path.resolve(__dirname, '../docs/openapi-ramzat.yaml')

export function createApp() {
  const app = express()
  app.set('trust proxy', true)

  // CORS for local dev (Vite -> API)
  app.use((req, res, next) => {
    const origin = req.headers.origin
    if (origin && (origin === config.appOrigin || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Access-Control-Allow-Credentials', 'true')
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204)
    return next()
  })

  app.use(cookieParser())
  app.use(express.json({ limit: '2mb' }))
  app.use(attachSession)

  app.get('/api/health', async (_req, res) => {
    try {
      const db = await checkDbHealth()
      res.json({ ok: true, db, service: 'storage-spaces-api', module: 'ramzat-core' })
    } catch (err) {
      res.status(503).json({ ok: false, db: false, error: err.message })
    }
  })

  app.get('/api/openapi.yaml', (_req, res) => {
    if (!fs.existsSync(OPENAPI_PATH)) return res.status(404).end()
    res.type('text/yaml; charset=utf-8').sendFile(OPENAPI_PATH)
  })

  // Ramzat module routes
  app.use('/api/auth', authRouter)
  app.use('/api/me/notification-settings', notificationSettingsRouter)
  app.use('/api/me', meRouter)
  app.use('/api/users', usersRouter)
  app.use('/api/chats', chatsRouter)
  app.use('/api/notifications', notificationsRouter)
  app.use('/api/events', eventsRouter)
  app.use('/api/media', mediaRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
