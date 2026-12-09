import { Router } from 'express'
import { config } from '../config.js'
import { pool, withTransaction } from '../db/pool.js'
import { DEFAULT_NOTIFICATION_MATRIX } from '../db/seed.js'
import { generateOtpCode, generateSessionToken, hashOtp, hashPassword, hashToken, verifyPassword } from '../lib/crypto.js'
import { ApiError, asyncHandler } from '../lib/errors.js'
import { formatPhoneDisplay, normalizePhone } from '../lib/phone.js'
import { authenticateSocialProvider, getProviderMeta, sendSmsCode } from '../lib/providers.js'
import {
  clearSessionCookie,
  parseDeviceInfo,
  requireAuth,
  serializePrivateUser,
  setSessionCookie,
} from '../middleware/auth.js'
import { wsHub } from '../ws/hub.js'

const router = Router()

const OTP_COOLDOWN_SEC = 30
const OTP_TTL_MIN = 5
const OTP_MAX_ATTEMPTS = 5
const SUPPORT_USER_ID = '55555555-5555-4555-8555-555555555555'

async function createSessionForUser(client, user, req) {
  const token = generateSessionToken()
  const tokenHash = hashToken(token)
  const dev = parseDeviceInfo(req)
  const expiresAt = new Date(Date.now() + config.sessionTtlDays * 24 * 60 * 60 * 1000)

  const res = await client.query(
    `
    INSERT INTO sessions (user_id, token_hash, device_name, device_type, browser, city, ip, user_agent, expires_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING id
    `,
    [user.id, tokenHash, dev.deviceName, dev.deviceType, dev.browser, user.city || 'Алматы', dev.ip, dev.userAgent, expiresAt],
  )
  return { token, sessionId: res.rows[0].id }
}

async function ensureUserDefaults(client, userId, telegramUsername = null) {
  await client.query(
    `
    INSERT INTO notification_settings (user_id, matrix, telegram_connected, telegram_username)
    VALUES ($1, $2::jsonb, $3, $4)
    ON CONFLICT (user_id) DO NOTHING
    `,
    [userId, JSON.stringify(DEFAULT_NOTIFICATION_MATRIX), Boolean(telegramUsername), telegramUsername],
  )

  // Ensure welcome support chat exists
  const supportUser = await client.query('SELECT id FROM users WHERE id = $1', [SUPPORT_USER_ID])
  if (supportUser.rowCount > 0 && userId !== SUPPORT_USER_ID) {
    const existing = await client.query(
      `
      SELECT c.id FROM chats c
      JOIN chat_participants cp ON cp.chat_id = c.id
      WHERE c.kind = 'support' AND cp.user_id = $1
      LIMIT 1
      `,
      [userId],
    )
    if (existing.rowCount === 0) {
      const chatRes = await client.query(`INSERT INTO chats (kind) VALUES ('support') RETURNING id`)
      const chatId = chatRes.rows[0].id
      await client.query(
        `
        INSERT INTO chat_participants (chat_id, user_id, participant_role)
        VALUES ($1, $2, 'renter'), ($1, $3, 'support')
        `,
        [chatId, userId, SUPPORT_USER_ID],
      )
      await client.query(
        `
        INSERT INTO messages (chat_id, sender_user_id, sender_type, body)
        VALUES ($1, $2, 'user', 'Добро пожаловать в Storage Spaces! Если появятся вопросы по аренде или размещению — пишите сюда.')
        `,
        [chatId, SUPPORT_USER_ID],
      )
    }
  }
}

router.get(
  '/providers',
  asyncHandler(async (_req, res) => {
    res.json({ providers: getProviderMeta() })
  }),
)

// 1. Registration by phone + password + consent
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { name, phone, password, role = 'Арендатор', agreeTerms } = req.body || {}
    const trimmedName = String(name || '').trim()
    const normPhone = normalizePhone(phone)

    if (trimmedName.split(/\s+/).length < 2) {
      throw new ApiError(400, 'INVALID_NAME', 'Укажите имя и фамилию')
    }
    if (!normPhone) {
      throw new ApiError(400, 'INVALID_PHONE', 'Введите корректный номер телефона (+7 ...)')
    }
    if (!password || String(password).length < 6) {
      throw new ApiError(400, 'WEAK_PASSWORD', 'Пароль должен содержать минимум 6 символов')
    }
    if (!agreeTerms) {
      throw new ApiError(400, 'TERMS_REQUIRED', 'Необходимо согласие с правилами платформы')
    }

    const existing = await pool.query('SELECT id FROM users WHERE phone = $1 AND deleted_at IS NULL', [normPhone])
    if (existing.rowCount > 0) {
      throw new ApiError(409, 'PHONE_ALREADY_REGISTERED', 'Аккаунт с этим номером уже существует. Войдите по паролю или SMS.')
    }

    const pwHash = await hashPassword(password)
    const primaryIntent = role === 'Владелец' ? 'Владелец' : 'Арендатор'

    const { user, token, sessionId } = await withTransaction(async (client) => {
      const userRes = await client.query(
        `
        INSERT INTO users (phone, phone_verified, password_hash, name, role, primary_intent, terms_accepted_at)
        VALUES ($1, TRUE, $2, $3, 'user', $4, NOW())
        RETURNING *
        `,
        [normPhone, pwHash, trimmedName, primaryIntent],
      )
      const createdUser = userRes.rows[0]
      await ensureUserDefaults(client, createdUser.id)
      const sess = await createSessionForUser(client, createdUser, req)
      return { user: createdUser, ...sess }
    })

    setSessionCookie(res, token)
    res.status(201).json({
      user: serializePrivateUser(user),
      sessionId,
      providerMeta: getProviderMeta(),
    })
  }),
)

// 2. Password login
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { phone, password } = req.body || {}
    const normPhone = normalizePhone(phone)
    if (!normPhone || !password) {
      throw new ApiError(400, 'INVALID_CREDENTIALS', 'Введите номер телефона и пароль')
    }

    const userRes = await pool.query('SELECT * FROM users WHERE phone = $1 AND deleted_at IS NULL', [normPhone])
    const user = userRes.rows[0]
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Неверный номер телефона или пароль')
    }

    const sess = await withTransaction((client) => createSessionForUser(client, user, req))
    setSessionCookie(res, sess.token)
    res.json({
      user: serializePrivateUser(user),
      sessionId: sess.sessionId,
    })
  }),
)

// 3. SMS OTP request (with resend cooldown and sandbox error simulation)
router.post(
  '/sms/request',
  asyncHandler(async (req, res) => {
    const { phone, purpose = 'login', simulateError = false } = req.body || {}
    const normPhone = normalizePhone(phone)
    if (!normPhone) {
      throw new ApiError(400, 'INVALID_PHONE', 'Введите номер телефона полностью')
    }
    if (!['login', 'password_reset'].includes(purpose)) {
      throw new ApiError(400, 'INVALID_PURPOSE', 'Некорректное назначение SMS-кода')
    }

    if (purpose === 'password_reset') {
      const exists = await pool.query('SELECT id FROM users WHERE phone = $1 AND deleted_at IS NULL', [normPhone])
      if (exists.rowCount === 0) {
        throw new ApiError(404, 'USER_NOT_FOUND', 'Аккаунт с этим номером не найден')
      }
    }

    // Cooldown check
    const recent = await pool.query(
      `
      SELECT created_at FROM otp_codes
      WHERE phone = $1 AND purpose = $2 AND consumed_at IS NULL
      ORDER BY created_at DESC LIMIT 1
      `,
      [normPhone, purpose],
    )
    if (recent.rowCount > 0) {
      const elapsedSec = Math.floor((Date.now() - new Date(recent.rows[0].created_at).getTime()) / 1000)
      if (elapsedSec < OTP_COOLDOWN_SEC && !req.body?.forceResend) {
        throw new ApiError(
          429,
          'OTP_COOLDOWN',
          `Повторная отправка доступна через ${OTP_COOLDOWN_SEC - elapsedSec} с`,
          { retryAfterSec: OTP_COOLDOWN_SEC - elapsedSec },
        )
      }
    }

    const code = generateOtpCode()
    const delivery = await sendSmsCode({ phone: normPhone, code, purpose, simulateError })

    const expiresAt = new Date(Date.now() + OTP_TTL_MIN * 60 * 1000)
    await pool.query(
      `
      INSERT INTO otp_codes (phone, purpose, code_hash, demo_code, max_attempts, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [normPhone, purpose, hashOtp(code), delivery.demoCode || null, OTP_MAX_ATTEMPTS, expiresAt],
    )

    res.json({
      ok: true,
      phone: formatPhoneDisplay(normPhone),
      purpose,
      retryAfterSec: OTP_COOLDOWN_SEC,
      expiresInSec: OTP_TTL_MIN * 60,
      maxAttempts: OTP_MAX_ATTEMPTS,
      providerMode: delivery.mode,
      ...(delivery.demoCode ? { demoCode: delivery.demoCode } : {}),
    })
  }),
)

// 4. SMS OTP verify (with attempt limit)
router.post(
  '/sms/verify',
  asyncHandler(async (req, res) => {
    const { phone, code } = req.body || {}
    const normPhone = normalizePhone(phone)
    const cleanCode = String(code || '').replace(/\D/g, '')

    if (!normPhone || cleanCode.length !== 4) {
      throw new ApiError(400, 'INVALID_OTP', 'Введите 4 цифры из SMS')
    }

    const otpRes = await pool.query(
      `
      SELECT * FROM otp_codes
      WHERE phone = $1 AND purpose = 'login' AND consumed_at IS NULL
      ORDER BY created_at DESC LIMIT 1
      `,
      [normPhone],
    )
    const otp = otpRes.rows[0]
    if (!otp) {
      throw new ApiError(400, 'OTP_NOT_FOUND', 'Сначала запросите код по SMS')
    }
    if (new Date(otp.expires_at).getTime() < Date.now()) {
      throw new ApiError(400, 'OTP_EXPIRED', 'Срок действия кода истёк. Запросите новый код.')
    }
    if (otp.attempts >= otp.max_attempts) {
      throw new ApiError(429, 'OTP_ATTEMPTS_EXCEEDED', 'Превышен лимит попыток. Запросите новый код по SMS.')
    }

    if (hashOtp(cleanCode) !== otp.code_hash) {
      const nextAttempts = otp.attempts + 1
      await pool.query('UPDATE otp_codes SET attempts = $1 WHERE id = $2', [nextAttempts, otp.id])
      const left = Math.max(0, otp.max_attempts - nextAttempts)
      throw new ApiError(
        left === 0 ? 429 : 400,
        left === 0 ? 'OTP_ATTEMPTS_EXCEEDED' : 'INVALID_OTP',
        left === 0
          ? 'Превышен лимит попыток. Запросите новый код по SMS.'
          : `Неверный код. Осталось попыток: ${left}`,
        { attemptsLeft: left },
      )
    }

    const { user, token, sessionId } = await withTransaction(async (client) => {
      await client.query('UPDATE otp_codes SET consumed_at = NOW(), demo_code = NULL WHERE id = $1', [otp.id])

      let uRes = await client.query('SELECT * FROM users WHERE phone = $1 AND deleted_at IS NULL', [normPhone])
      let u = uRes.rows[0]
      if (!u) {
        const created = await client.query(
          `
          INSERT INTO users (phone, phone_verified, name, role, primary_intent, terms_accepted_at)
          VALUES ($1, TRUE, $2, 'user', 'Арендатор', NOW())
          RETURNING *
          `,
          [normPhone, `Пользователь ${normPhone.slice(-4)}`],
        )
        u = created.rows[0]
        await ensureUserDefaults(client, u.id)
      }
      const sess = await createSessionForUser(client, u, req)
      return { user: u, ...sess }
    })

    setSessionCookie(res, token)
    res.json({
      user: serializePrivateUser(user),
      sessionId,
    })
  }),
)

// 5. Password reset confirm via SMS OTP
router.post(
  '/password/reset-confirm',
  asyncHandler(async (req, res) => {
    const { phone, code, newPassword } = req.body || {}
    const normPhone = normalizePhone(phone)
    const cleanCode = String(code || '').replace(/\D/g, '')

    if (!normPhone || cleanCode.length !== 4) {
      throw new ApiError(400, 'INVALID_OTP', 'Укажите телефон и 4-значный код из SMS')
    }
    if (!newPassword || String(newPassword).length < 8) {
      throw new ApiError(400, 'WEAK_PASSWORD', 'Новый пароль — минимум 8 символов')
    }

    const otpRes = await pool.query(
      `
      SELECT * FROM otp_codes
      WHERE phone = $1 AND purpose = 'password_reset' AND consumed_at IS NULL
      ORDER BY created_at DESC LIMIT 1
      `,
      [normPhone],
    )
    const otp = otpRes.rows[0]
    if (!otp) throw new ApiError(400, 'OTP_NOT_FOUND', 'Сначала запросите SMS-код для восстановления')
    if (new Date(otp.expires_at).getTime() < Date.now()) {
      throw new ApiError(400, 'OTP_EXPIRED', 'Срок действия кода истёк')
    }
    if (otp.attempts >= otp.max_attempts) {
      throw new ApiError(429, 'OTP_ATTEMPTS_EXCEEDED', 'Превышен лимит попыток. Запросите новый код.')
    }
    if (hashOtp(cleanCode) !== otp.code_hash) {
      await pool.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [otp.id])
      throw new ApiError(400, 'INVALID_OTP', 'Неверный код из SMS')
    }

    const pwHash = await hashPassword(newPassword)
    const { user, token, sessionId } = await withTransaction(async (client) => {
      await client.query('UPDATE otp_codes SET consumed_at = NOW(), demo_code = NULL WHERE id = $1', [otp.id])
      const uRes = await client.query(
        `
        UPDATE users SET password_hash = $1, updated_at = NOW()
        WHERE phone = $2 AND deleted_at IS NULL
        RETURNING *
        `,
        [pwHash, normPhone],
      )
      const u = uRes.rows[0]
      if (!u) throw new ApiError(404, 'USER_NOT_FOUND', 'Аккаунт не найден')

      // Revoke all previous sessions on password reset
      await client.query('UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL', [u.id])
      const sess = await createSessionForUser(client, u, req)
      return { user: u, ...sess }
    })

    wsHub.disconnectUser(user.id)
    setSessionCookie(res, token)
    res.json({
      ok: true,
      user: serializePrivateUser(user),
      sessionId,
    })
  }),
)

// 6. Separate social auth scenarios: Google, Apple, Telegram
async function handleSocialAuth(provider, req, res) {
  const profile = await authenticateSocialProvider(provider, req.body || {})
  const normPhone = normalizePhone(profile.phone)

  const { user, token, sessionId } = await withTransaction(async (client) => {
    const linked = await client.query(
      `
      SELECT u.* FROM social_identities si
      JOIN users u ON u.id = si.user_id
      WHERE si.provider = $1 AND si.provider_user_id = $2 AND u.deleted_at IS NULL
      `,
      [provider, profile.providerUserId],
    )

    let u = linked.rows[0]
    if (!u && normPhone) {
      const byPhone = await client.query('SELECT * FROM users WHERE phone = $1 AND deleted_at IS NULL', [normPhone])
      u = byPhone.rows[0]
    }
    if (!u) {
      const created = await client.query(
        `
        INSERT INTO users (phone, phone_verified, name, email, role, primary_intent, terms_accepted_at)
        VALUES ($1, TRUE, $2, $3, 'user', 'Арендатор', NOW())
        RETURNING *
        `,
        [normPhone || `+7709${String(Date.now()).slice(-7)}`, profile.name, profile.email],
      )
      u = created.rows[0]
    }

    await client.query(
      `
      INSERT INTO social_identities (user_id, provider, provider_user_id, username, email)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (provider, provider_user_id) DO NOTHING
      `,
      [u.id, provider, profile.providerUserId, profile.username, profile.email],
    )

    await ensureUserDefaults(client, u.id, provider === 'telegram' ? profile.username : null)
    const sess = await createSessionForUser(client, u, req)
    return { user: u, ...sess }
  })

  setSessionCookie(res, token)
  res.json({
    provider,
    providerMode: profile.mode,
    user: serializePrivateUser(user),
    sessionId,
  })
}

router.post('/social/google', asyncHandler((req, res) => handleSocialAuth('google', req, res)))
router.post('/social/apple', asyncHandler((req, res) => handleSocialAuth('apple', req, res)))
router.post('/social/telegram', asyncHandler((req, res) => handleSocialAuth('telegram', req, res)))

// 7. Logout (current session or all sessions)
router.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    const all = Boolean(req.body?.all)
    if (all) {
      await pool.query('UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL', [req.user.id])
      wsHub.disconnectUser(req.user.id)
    } else {
      await pool.query('UPDATE sessions SET revoked_at = NOW() WHERE id = $1', [req.sessionId])
      wsHub.disconnectSession(req.sessionId)
    }
    clearSessionCookie(res)
    res.json({ ok: true, all })
  }),
)

export default router
