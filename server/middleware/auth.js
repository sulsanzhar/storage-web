import { config } from '../config.js'
import { pool } from '../db/pool.js'
import { hashToken } from '../lib/crypto.js'
import { ApiError } from '../lib/errors.js'
import { formatPhoneDisplay } from '../lib/phone.js'

export function parseDeviceInfo(req) {
  const ua = String(req.headers['user-agent'] || '')
  const isMobile = /iPhone|Android|Mobile|iPad/i.test(ua)
  let deviceName = 'Компьютер'
  if (/Macintosh|Mac OS/i.test(ua)) deviceName = 'MacBook / macOS'
  else if (/iPhone/i.test(ua)) deviceName = 'iPhone'
  else if (/iPad/i.test(ua)) deviceName = 'iPad'
  else if (/Android/i.test(ua)) deviceName = 'Android'
  else if (/Windows/i.test(ua)) deviceName = 'Windows ПК'
  else if (/Linux/i.test(ua)) deviceName = 'Linux ПК'

  let browser = 'Браузер'
  if (/Edg\//i.test(ua)) browser = 'Edge'
  else if (/Chrome\//i.test(ua)) browser = 'Chrome'
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari'
  else if (/Firefox\//i.test(ua)) browser = 'Firefox'

  const ip =
    String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    '127.0.0.1'

  return {
    deviceName,
    deviceType: isMobile ? 'mobile' : 'desktop',
    browser,
    userAgent: ua.slice(0, 300),
    ip,
  }
}

export function setSessionCookie(res, token) {
  res.cookie(config.sessionCookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
    maxAge: config.sessionTtlDays * 24 * 60 * 60 * 1000,
  })
}

export function clearSessionCookie(res) {
  res.clearCookie(config.sessionCookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
  })
}

export function serializePrivateUser(u) {
  return {
    id: u.id,
    name: u.name,
    phone: formatPhoneDisplay(u.phone),
    phoneRaw: u.phone,
    phoneVerified: u.phone_verified,
    email: u.email || '',
    city: u.city || 'Алматы',
    role: u.primary_intent || 'Арендатор',
    systemRole: u.role,
    canRent: true,
    canList: true,
    photo: u.avatar_url || null,
    avatarMediaId: u.avatar_media_id || null,
    rating: Number(u.rating || 5.0),
    createdAt: u.created_at,
  }
}

export function serializePublicUser(u, isOnline = false) {
  return {
    id: u.id,
    name: u.name,
    city: u.city || 'Алматы',
    role: u.primary_intent || 'Арендатор',
    systemRole: u.role,
    photo: u.avatar_url || null,
    rating: Number(u.rating || 5.0),
    online: isOnline,
    lastSeenAt: u.last_seen_at,
  }
}

export async function resolveSessionFromToken(rawToken) {
  if (!rawToken) return null
  const tokenHash = hashToken(rawToken)
  const res = await pool.query(
    `
    SELECT
      s.id AS session_id,
      s.user_id,
      s.expires_at,
      u.id, u.phone, u.phone_verified, u.name, u.email, u.city,
      u.role, u.primary_intent, u.avatar_media_id, u.avatar_url,
      u.rating, u.last_seen_at, u.created_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = $1
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
      AND u.deleted_at IS NULL
    `,
    [tokenHash],
  )
  const row = res.rows[0]
  if (!row) return null

  // Touch last_active_at asynchronously (non-blocking)
  pool
    .query('UPDATE sessions SET last_active_at = NOW() WHERE id = $1', [row.session_id])
    .catch(() => {})
  pool
    .query('UPDATE users SET last_seen_at = NOW() WHERE id = $1', [row.id])
    .catch(() => {})

  return {
    sessionId: row.session_id,
    user: row,
  }
}

export async function attachSession(req, _res, next) {
  try {
    const cookieToken = req.cookies?.[config.sessionCookieName]
    const authHeader = req.headers.authorization
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
    const token = cookieToken || bearerToken

    if (token) {
      const resolved = await resolveSessionFromToken(token)
      if (resolved) {
        req.sessionId = resolved.sessionId
        req.user = resolved.user
      }
    }
    next()
  } catch (err) {
    next(err)
  }
}

/**
 * Shared middleware exported for all four team modules (Ramzat, Sanjar, Amirzhan, Adylzhan).
 */
export function requireAuth(req, _res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Требуется вход в аккаунт'))
  }
  return next()
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Требуется вход в аккаунт'))
    }
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'Недостаточно прав для этого действия'))
    }
    return next()
  }
}
