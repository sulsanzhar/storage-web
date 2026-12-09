import { Router } from 'express'
import { ApiError, asyncHandler } from '../lib/errors.js'
import { requireAuth } from '../middleware/auth.js'
import { emitDomainEvent } from '../services/events.js'

const router = Router()

/**
 * POST /api/events
 * Endpoint for cross-module domain events (Amirzhan moderation, Adylzhan booking/payment/reminders, Sanjar reviews).
 * Deduplicates strictly by unique `eventId`.
 */
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { eventId, eventType, sourceModule = 'external', targetUserIds = [], chatId = null, systemMessage = null, notification = null, payload = {} } =
      req.body || {}

    if (!eventId || !eventType) {
      throw new ApiError(400, 'INVALID_EVENT', 'Поля eventId и eventType обязательны')
    }

    const result = await emitDomainEvent({
      eventId: String(eventId),
      eventType: String(eventType),
      sourceModule: String(sourceModule),
      targetUserIds: Array.isArray(targetUserIds) ? targetUserIds : [],
      chatId,
      systemMessage,
      notification,
      payload,
    })

    res.status(result.deduplicated ? 200 : 201).json(result)
  }),
)

export default router
