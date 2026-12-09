import { Router } from 'express'
import { pool } from '../db/pool.js'
import { ApiError, asyncHandler } from '../lib/errors.js'
import { serializePublicUser } from '../middleware/auth.js'
import { wsHub } from '../ws/hub.js'

const router = Router()

// Public profile endpoint for other modules (Sanjar, Amirzhan, Adylzhan)
// Never exposes phone, email, password, or private settings.
router.get(
  '/:id/public',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `
      SELECT id, name, city, role, primary_intent, avatar_url, rating, last_seen_at
      FROM users
      WHERE id = $1 AND deleted_at IS NULL
      `,
      [req.params.id],
    )
    const user = result.rows[0]
    if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'Пользователь не найден')
    res.json({
      user: serializePublicUser(user, wsHub.isUserOnline(user.id)),
    })
  }),
)

export default router
