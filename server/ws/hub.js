import { WebSocketServer } from 'ws'
import { config } from '../config.js'
import { pool } from '../db/pool.js'
import { resolveSessionFromToken } from '../middleware/auth.js'

function parseCookies(cookieHeader = '') {
  const out = {}
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    if (k) out[k] = decodeURIComponent(v)
  }
  return out
}

class WsHub {
  constructor() {
    this.wss = null
    this.userSockets = new Map() // userId -> Set<ws>
    this.sessionSockets = new Map() // sessionId -> Set<ws>
  }

  attach(httpServer) {
    this.wss = new WebSocketServer({ server: httpServer, path: '/ws' })

    this.wss.on('connection', async (ws, req) => {
      try {
        const cookies = parseCookies(req.headers.cookie)
        const url = new URL(req.url || '/ws', 'http://localhost')
        const rawToken = cookies[config.sessionCookieName] || url.searchParams.get('token')
        const resolved = await resolveSessionFromToken(rawToken)

        if (!resolved) {
          ws.close(4001, 'Unauthorized')
          return
        }

        const { user, sessionId } = resolved
        ws.userId = user.id
        ws.sessionId = sessionId

        const wasOnline = this.isUserOnline(user.id)
        if (!this.userSockets.has(user.id)) this.userSockets.set(user.id, new Set())
        this.userSockets.get(user.id).add(ws)

        if (!this.sessionSockets.has(sessionId)) this.sessionSockets.set(sessionId, new Set())
        this.sessionSockets.get(sessionId).add(ws)

        ws.send(JSON.stringify({ type: 'connected', userId: user.id, sessionId }))

        if (!wasOnline) {
          this.broadcastPresence(user.id, true).catch(() => {})
        }

        ws.on('message', (buf) => {
          this.handleClientMessage(ws, buf).catch(() => {})
        })

        ws.on('close', () => {
          const uSet = this.userSockets.get(user.id)
          if (uSet) {
            uSet.delete(ws)
            if (uSet.size === 0) {
              this.userSockets.delete(user.id)
              pool.query('UPDATE users SET last_seen_at = NOW() WHERE id = $1', [user.id]).catch(() => {})
              this.broadcastPresence(user.id, false).catch(() => {})
            }
          }
          const sSet = this.sessionSockets.get(sessionId)
          if (sSet) {
            sSet.delete(ws)
            if (sSet.size === 0) this.sessionSockets.delete(sessionId)
          }
        })
      } catch {
        ws.close(1011, 'Server error')
      }
    })
  }

  async handleClientMessage(ws, buf) {
    let msg
    try {
      msg = JSON.parse(String(buf))
    } catch {
      return
    }

    if (msg.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }))
      return
    }

    if (msg.type === 'typing' && msg.chatId) {
      const peers = await pool.query(
        `
        SELECT cp2.user_id
        FROM chat_participants cp1
        JOIN chat_participants cp2 ON cp2.chat_id = cp1.chat_id AND cp2.user_id <> cp1.user_id
        WHERE cp1.chat_id = $1 AND cp1.user_id = $2
        `,
        [msg.chatId, ws.userId],
      )
      const peerIds = peers.rows.map((r) => r.user_id)
      this.sendToUsers(peerIds, {
        type: 'chat:typing',
        chatId: msg.chatId,
        userId: ws.userId,
        isTyping: Boolean(msg.isTyping),
      })
    }
  }

  async broadcastPresence(userId, online) {
    const res = await pool.query(
      `
      SELECT DISTINCT cp2.user_id
      FROM chat_participants cp1
      JOIN chat_participants cp2 ON cp2.chat_id = cp1.chat_id AND cp2.user_id <> cp1.user_id
      WHERE cp1.user_id = $1
      `,
      [userId],
    )
    const peerIds = res.rows.map((r) => r.user_id)
    this.sendToUsers(peerIds, {
      type: 'presence',
      userId,
      online,
      lastSeenAt: new Date().toISOString(),
    })
  }

  isUserOnline(userId) {
    const set = this.userSockets.get(userId)
    return Boolean(set && set.size > 0)
  }

  sendToUser(userId, payload) {
    const set = this.userSockets.get(userId)
    if (!set || set.size === 0) return
    const data = JSON.stringify(payload)
    for (const ws of set) {
      if (ws.readyState === 1) ws.send(data)
    }
  }

  sendToUsers(userIds, payload) {
    for (const uid of new Set(userIds)) {
      this.sendToUser(uid, payload)
    }
  }

  disconnectSession(sessionId) {
    const set = this.sessionSockets.get(sessionId)
    if (!set) return
    for (const ws of set) {
      try {
        ws.send(JSON.stringify({ type: 'session:revoked', sessionId }))
        ws.close(4003, 'Session revoked')
      } catch {
      }
    }
    this.sessionSockets.delete(sessionId)
  }

  disconnectUser(userId) {
    const set = this.userSockets.get(userId)
    if (!set) return
    for (const ws of set) {
      try {
        ws.send(JSON.stringify({ type: 'session:revoked' }))
        ws.close(4003, 'Session revoked')
      } catch {
      }
    }
    this.userSockets.delete(userId)
  }
}

export const wsHub = new WsHub()
