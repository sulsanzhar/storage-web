import { Router } from 'express'
import { pool } from '../db/pool.js'
import { DEFAULT_NOTIFICATION_MATRIX } from '../db/seed.js'
import { ApiError, asyncHandler } from '../lib/errors.js'
import { requireAuth } from '../middleware/auth.js'
import { formatNotificationRow, getUnreadNotificationsCount } from '../services/events.js'
import { wsHub } from '../ws/hub.js'

const router = Router()
router.use(requireAuth)

// GET /api/notifications?tab=all|unread|rentals|listings|messages
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const tab = String(req.query.tab || 'all')
    let where = 'user_id = $1'
    const params = [req.user.id]

    if (tab === 'unread') {
      where += ' AND is_read = FALSE'
    } else if (['rentals', 'listings', 'messages', 'system'].includes(tab)) {
      where += ' AND category = $2'
      params.push(tab)
    }

    const [rows, unreadCount] = await Promise.all([
      pool.query(`SELECT * FROM notifications WHERE ${where} ORDER BY created_at DESC LIMIT 100`, params),
      getUnreadNotificationsCount(req.user.id),
    ])

    res.json({
      notifications: rows.rows.map(formatNotificationRow),
      unreadCount,
    })
  }),
)

// PATCH /api/notifications/:id/read
router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const updated = await pool.query(
      `
      UPDATE notifications
      SET is_read = TRUE, read_at = NOW()
      WHERE id = $1 AND user_id = $2
      RETURNING id
      `,
      [req.params.id, req.user.id],
    )
    if (updated.rowCount === 0) {
      throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Уведомление не найдено')
    }

    const unreadCount = await getUnreadNotificationsCount(req.user.id)
    wsHub.sendToUser(req.user.id, {
      type: 'notification:read',
      id: req.params.id,
      unreadCount,
    })
    res.json({ ok: true, unreadCount })
  }),
)

// POST /api/notifications/read-all
router.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    await pool.query(
      'UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE user_id = $1 AND is_read = FALSE',
      [req.user.id],
    )
    wsHub.sendToUser(req.user.id, {
      type: 'notification:read_all',
      unreadCount: 0,
    })
    res.json({ ok: true, unreadCount: 0 })
  }),
)

export default router

// Separate router mounted at /api/me/notification-settings
export const notificationSettingsRouter = Router()
notificationSettingsRouter.use(requireAuth)

notificationSettingsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const resSet = await pool.query('SELECT * FROM notification_settings WHERE user_id = $1', [req.user.id])
    const row = resSet.rows[0]
    res.json({
      matrix: row?.matrix || DEFAULT_NOTIFICATION_MATRIX,
      telegramConnected: Boolean(row?.telegram_connected),
      telegramUsername: row?.telegram_username || null,
    })
  }),
)

notificationSettingsRouter.put(
  '/',
  asyncHandler(async (req, res) => {
    const { matrix, telegramConnected, telegramUsername } = req.body || {}
    if (!matrix || typeof matrix !== 'object') {
      throw new ApiError(400, 'INVALID_MATRIX', 'Передайте матрицу уведомлений')
    }

    const tgConnected = Boolean(telegramConnected)
    const tgUser = tgConnected
      ? String(telegramUsername || `@${req.user.name.toLowerCase().replace(/[^a-zа-я0-9]+/gi, '_')}`).slice(0, 64)
      : null

    const saved = await pool.query(
      `
      INSERT INTO notification_settings (user_id, matrix, telegram_connected, telegram_username, updated_at)
      VALUES ($1, $2::jsonb, $3, $4, NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        matrix = EXCLUDED.matrix,
        telegram_connected = EXCLUDED.telegram_connected,
        telegram_username = EXCLUDED.telegram_username,
        updated_at = NOW()
      RETURNING *
      `,
      [req.user.id, JSON.stringify(matrix), tgConnected, tgUser],
    )

    const row = saved.rows[0]
    res.json({
      matrix: row.matrix,
      telegramConnected: row.telegram_connected,
      telegramUsername: row.telegram_username,
    })
  }),
)
