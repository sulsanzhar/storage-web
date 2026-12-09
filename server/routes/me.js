import { Router } from 'express'
import multer from 'multer'
import { pool, withTransaction } from '../db/pool.js'
import { generateOtpCode, hashOtp, hashPassword, verifyPassword } from '../lib/crypto.js'
import { ApiError, asyncHandler } from '../lib/errors.js'
import { saveMediaFile } from '../lib/mediaAdapter.js'
import { formatPhoneDisplay, normalizePhone } from '../lib/phone.js'
import { sendSmsCode } from '../lib/providers.js'
import { getActiveAndFutureRentals } from '../lib/rentalsAdapter.js'
import { clearSessionCookie, requireAuth, serializePrivateUser } from '../middleware/auth.js'
import { wsHub } from '../ws/hub.js'

const router = Router()
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
})

router.use(requireAuth)

// GET /api/me
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const userRes = await pool.query('SELECT * FROM users WHERE id = $1 AND deleted_at IS NULL', [req.user.id])
    const user = userRes.rows[0]
    if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'Пользователь не найден')
    res.json({
      user: serializePrivateUser(user),
      sessionId: req.sessionId,
    })
  }),
)

// PATCH /api/me (name, email, city, role/primaryIntent)
router.patch(
  '/',
  asyncHandler(async (req, res) => {
    const { name, email, city, role } = req.body || {}
    const updates = []
    const values = []
    let idx = 1

    if (name !== undefined) {
      const trimmed = String(name).trim()
      if (trimmed.length < 2) throw new ApiError(400, 'INVALID_NAME', 'Укажите имя')
      updates.push(`name = $${idx++}`)
      values.push(trimmed)
    }
    if (email !== undefined) {
      const trimmedEmail = String(email).trim()
      if (trimmedEmail && !/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
        throw new ApiError(400, 'INVALID_EMAIL', 'Некорректный формат email')
      }
      updates.push(`email = $${idx++}`)
      values.push(trimmedEmail || null)
    }
    if (city !== undefined) {
      const trimmedCity = String(city).trim()
      if (!trimmedCity) throw new ApiError(400, 'INVALID_CITY', 'Укажите город')
      updates.push(`city = $${idx++}`)
      values.push(trimmedCity)
    }
    if (role !== undefined && ['Арендатор', 'Владелец'].includes(role)) {
      updates.push(`primary_intent = $${idx++}`)
      values.push(role)
    }

    if (updates.length === 0) {
      return res.json({ user: serializePrivateUser(req.user) })
    }

    updates.push(`updated_at = NOW()`)
    values.push(req.user.id)

    const updated = await pool.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      values,
    )
    res.json({ user: serializePrivateUser(updated.rows[0]) })
  }),
)

// POST /api/me/avatar (JPG/PNG <= 5 MB)
router.post(
  '/avatar',
  avatarUpload.single('file'),
  asyncHandler(async (req, res) => {
    const media = await saveMediaFile({
      ownerUserId: req.user.id,
      scope: 'avatar',
      visibility: 'public',
      file: req.file,
    })

    const updated = await pool.query(
      `UPDATE users SET avatar_media_id = $1, avatar_url = $2, updated_at = NOW() WHERE id = $3 RETURNING *`,
      [media.mediaId, media.url, req.user.id],
    )
    res.json({
      user: serializePrivateUser(updated.rows[0]),
      media,
    })
  }),
)

// DELETE /api/me/avatar
router.delete(
  '/avatar',
  asyncHandler(async (req, res) => {
    const updated = await pool.query(
      `UPDATE users SET avatar_media_id = NULL, avatar_url = NULL, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [req.user.id],
    )
    res.json({ user: serializePrivateUser(updated.rows[0]) })
  }),
)

// POST /api/me/phone/request-change
router.post(
  '/phone/request-change',
  asyncHandler(async (req, res) => {
    const { phone, simulateError = false } = req.body || {}
    const normPhone = normalizePhone(phone)
    if (!normPhone) throw new ApiError(400, 'INVALID_PHONE', 'Введите корректный номер телефона')
    if (normPhone === req.user.phone) {
      throw new ApiError(400, 'SAME_PHONE', 'Новый номер совпадает с текущим')
    }

    const taken = await pool.query('SELECT id FROM users WHERE phone = $1 AND deleted_at IS NULL', [normPhone])
    if (taken.rowCount > 0) {
      throw new ApiError(409, 'PHONE_TAKEN', 'Этот номер уже привязан к другому аккаунту')
    }

    const code = generateOtpCode()
    const delivery = await sendSmsCode({ phone: normPhone, code, purpose: 'phone_change', simulateError })
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000)

    await pool.query(
      `
      INSERT INTO otp_codes (phone, purpose, user_id, code_hash, demo_code, max_attempts, expires_at)
      VALUES ($1, 'phone_change', $2, $3, $4, 5, $5)
      `,
      [normPhone, req.user.id, hashOtp(code), delivery.demoCode || null, expiresAt],
    )

    res.json({
      ok: true,
      phone: formatPhoneDisplay(normPhone),
      providerMode: delivery.mode,
      ...(delivery.demoCode ? { demoCode: delivery.demoCode } : {}),
    })
  }),
)

// POST /api/me/phone/confirm-change
router.post(
  '/phone/confirm-change',
  asyncHandler(async (req, res) => {
    const { phone, code } = req.body || {}
    const normPhone = normalizePhone(phone)
    const cleanCode = String(code || '').replace(/\D/g, '')
    if (!normPhone || cleanCode.length !== 4) {
      throw new ApiError(400, 'INVALID_OTP', 'Укажите новый номер и 4-значный код из SMS')
    }

    const otpRes = await pool.query(
      `
      SELECT * FROM otp_codes
      WHERE phone = $1 AND purpose = 'phone_change' AND user_id = $2 AND consumed_at IS NULL
      ORDER BY created_at DESC LIMIT 1
      `,
      [normPhone, req.user.id],
    )
    const otp = otpRes.rows[0]
    if (!otp) throw new ApiError(400, 'OTP_NOT_FOUND', 'Сначала запросите SMS-код на новый номер')
    if (new Date(otp.expires_at).getTime() < Date.now()) {
      throw new ApiError(400, 'OTP_EXPIRED', 'Срок действия кода истёк')
    }
    if (otp.attempts >= otp.max_attempts) {
      throw new ApiError(429, 'OTP_ATTEMPTS_EXCEEDED', 'Превышен лимит попыток')
    }
    if (hashOtp(cleanCode) !== otp.code_hash) {
      await pool.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [otp.id])
      throw new ApiError(400, 'INVALID_OTP', 'Неверный код подтверждения')
    }

    const updatedUser = await withTransaction(async (client) => {
      await client.query('UPDATE otp_codes SET consumed_at = NOW(), demo_code = NULL WHERE id = $1', [otp.id])
      const resUser = await client.query(
        'UPDATE users SET phone = $1, phone_verified = TRUE, updated_at = NOW() WHERE id = $2 RETURNING *',
        [normPhone, req.user.id],
      )
      return resUser.rows[0]
    })

    res.json({ user: serializePrivateUser(updatedUser) })
  }),
)

// PATCH /api/me/password
router.patch(
  '/password',
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {}
    if (!newPassword || String(newPassword).length < 8) {
      throw new ApiError(400, 'WEAK_PASSWORD', 'Новый пароль — минимум 8 символов')
    }

    const uRes = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id])
    const currentHash = uRes.rows[0]?.password_hash

    if (currentHash) {
      if (!currentPassword) throw new ApiError(400, 'CURRENT_PASSWORD_REQUIRED', 'Введите текущий пароль')
      const ok = await verifyPassword(currentPassword, currentHash)
      if (!ok) throw new ApiError(400, 'WRONG_PASSWORD', 'Текущий пароль указан неверно')
      if (currentPassword === newPassword) {
        throw new ApiError(400, 'SAME_PASSWORD', 'Новый пароль совпадает с текущим')
      }
    }

    const nextHash = await hashPassword(newPassword)
    await pool.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [nextHash, req.user.id])
    res.json({ ok: true })
  }),
)

// GET /api/me/sessions
router.get(
  '/sessions',
  asyncHandler(async (req, res) => {
    const rows = await pool.query(
      `
      SELECT id, device_name, device_type, browser, city, ip, created_at, last_active_at
      FROM sessions
      WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
      ORDER BY (id = $2) DESC, last_active_at DESC
      `,
      [req.user.id, req.sessionId],
    )

    res.json({
      sessions: rows.rows.map((s) => ({
        id: s.id,
        deviceName: s.device_name,
        deviceType: s.device_type,
        browser: s.browser,
        city: s.city,
        ip: s.ip,
        createdAt: s.created_at,
        lastActiveAt: s.last_active_at,
        current: s.id === req.sessionId,
      })),
    })
  }),
)

// DELETE /api/me/sessions/:sessionId (revoke a specific session)
router.delete(
  '/sessions/:sessionId',
  asyncHandler(async (req, res) => {
    const { sessionId } = req.params
    const result = await pool.query(
      `
      UPDATE sessions SET revoked_at = NOW()
      WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
      RETURNING id
      `,
      [sessionId, req.user.id],
    )
    if (result.rowCount === 0) {
      throw new ApiError(404, 'SESSION_NOT_FOUND', 'Сессия не найдена')
    }
    wsHub.disconnectSession(sessionId)
    const revokedCurrent = sessionId === req.sessionId
    if (revokedCurrent) clearSessionCookie(res)
    res.json({ ok: true, revokedCurrent })
  }),
)

// DELETE /api/me/sessions (revoke all other sessions, or all if includeCurrent=true)
router.delete(
  '/sessions',
  asyncHandler(async (req, res) => {
    const includeCurrent = req.query.includeCurrent === 'true'
    const revoked = includeCurrent
      ? await pool.query(
          'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL RETURNING id',
          [req.user.id],
        )
      : await pool.query(
          'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL RETURNING id',
          [req.user.id, req.sessionId],
        )

    for (const row of revoked.rows) {
      wsHub.disconnectSession(row.id)
    }
    if (includeCurrent) clearSessionCookie(res)
    res.json({ ok: true, revokedCount: revoked.rowCount })
  }),
)

// DELETE /api/me (checks active & future rentals via Adylzhan's module adapter)
router.delete(
  '/',
  asyncHandler(async (req, res) => {
    const activeRentals = await getActiveAndFutureRentals(req.user.id)
    if (activeRentals.length > 0) {
      throw new ApiError(
        409,
        'ACTIVE_RENTALS_EXIST',
        'Нельзя удалить аккаунт при наличии текущих или будущих аренд',
        { activeRentalsCount: activeRentals.length },
      )
    }

    await withTransaction(async (client) => {
      await client.query('UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1', [req.user.id])
      await client.query(
        `
        UPDATE users
        SET deleted_at = NOW(),
            phone = CONCAT('deleted_', id, '_', phone),
            email = NULL,
            avatar_url = NULL,
            avatar_media_id = NULL,
            updated_at = NOW()
        WHERE id = $1
        `,
        [req.user.id],
      )
    })

    wsHub.disconnectUser(req.user.id)
    clearSessionCookie(res)
    res.json({ ok: true })
  }),
)

export default router
