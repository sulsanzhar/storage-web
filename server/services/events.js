import { pool, withTransaction } from '../db/pool.js'
import { DEFAULT_NOTIFICATION_MATRIX } from '../db/seed.js'
import { dispatchExternalNotification } from '../lib/providers.js'
import { wsHub } from '../ws/hub.js'

const KIND_TO_MATRIX_EVENT = {
  message: 'chat',
  request: 'status',
  published: 'status',
  rejected: 'status',
  rent: 'remind',
  review: 'remind',
  system: 'status',
}

export function formatNotificationRow(row) {
  const created = new Date(row.created_at)
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startYesterday = new Date(startToday.getTime() - 24 * 60 * 60 * 1000)

  let day = 'earlier'
  if (created >= startToday) day = 'today'
  else if (created >= startYesterday) day = 'yesterday'

  const hh = String(created.getHours()).padStart(2, '0')
  const mm = String(created.getMinutes()).padStart(2, '0')
  const dd = String(created.getDate()).padStart(2, '0')
  const mo = String(created.getMonth() + 1).padStart(2, '0')
  const time = day === 'earlier' ? `${dd}.${mo}` : `${hh}:${mm}`

  return {
    id: row.id,
    eventId: row.event_id,
    kind: row.kind,
    cat: row.category,
    day,
    time,
    unread: !row.is_read,
    title: row.title,
    text: row.body,
    action: row.action_to
      ? {
          label: row.action_label || 'Открыть',
          to: row.action_to,
          primary: Boolean(row.action_primary),
        }
      : null,
    deliveryChannels: row.delivery_channels || [],
    createdAt: row.created_at,
  }
}

export async function getUnreadNotificationsCount(userId) {
  const res = await pool.query(
    'SELECT COUNT(*)::int AS cnt FROM notifications WHERE user_id = $1 AND is_read = FALSE',
    [userId],
  )
  return res.rows[0]?.cnt || 0
}

/**
 * Idempotent domain event processor for all four modules (Amirzhan, Adylzhan, Sanjar, Ramzat).
 * Deduplicates strictly by `eventId`.
 */
export async function emitDomainEvent({
  eventId,
  eventType,
  sourceModule = 'ramzat',
  targetUserIds = [],
  chatId = null,
  systemMessage = null, // { kind: 'info'|'ok'|'pay'|'date', text: string }
  notification = null, // { kind, category, title, body, actionLabel?, actionTo?, actionPrimary? }
  payload = {},
}) {
  if (!eventId) {
    throw new Error('eventId is required for idempotent event processing')
  }

  const outcome = await withTransaction(async (client) => {
    const inserted = await client.query(
      `
      INSERT INTO domain_events (event_id, event_type, source_module, payload)
      VALUES ($1, $2, $3, $4::jsonb)
      ON CONFLICT (event_id) DO NOTHING
      RETURNING event_id
      `,
      [eventId, eventType, sourceModule, JSON.stringify(payload || {})],
    )

    if (inserted.rowCount === 0) {
      return { deduplicated: true, notifications: [], systemMessageRow: null }
    }

    let systemMessageRow = null
    if (chatId && systemMessage?.text) {
      const msgRes = await client.query(
        `
        INSERT INTO messages (chat_id, sender_user_id, sender_type, system_kind, event_id, body)
        VALUES ($1, NULL, 'system', $2, $3, $4)
        ON CONFLICT (event_id) DO NOTHING
        RETURNING *
        `,
        [chatId, systemMessage.kind || 'info', eventId, systemMessage.text],
      )
      systemMessageRow = msgRes.rows[0] || null
      if (systemMessageRow) {
        await client.query('UPDATE chats SET updated_at = NOW() WHERE id = $1', [chatId])
      }
    }

    const createdNotifs = []
    if (notification && targetUserIds.length > 0) {
      const matrixKey = KIND_TO_MATRIX_EVENT[notification.kind] || 'status'

      for (const uid of new Set(targetUserIds)) {
        const uRes = await client.query(
          `
          SELECT u.id, u.email, u.phone, ns.matrix, ns.telegram_connected
          FROM users u
          LEFT JOIN notification_settings ns ON ns.user_id = u.id
          WHERE u.id = $1 AND u.deleted_at IS NULL
          `,
          [uid],
        )
        const u = uRes.rows[0]
        if (!u) continue

        const matrix = u.matrix || DEFAULT_NOTIFICATION_MATRIX
        const rowPrefs = matrix[matrixKey] || { push: true, tg: false, sms: false, email: false }
        const deliveries = []
        for (const ch of ['push', 'tg', 'sms', 'email']) {
          if (!rowPrefs[ch]) continue
          if (ch === 'tg' && !u.telegram_connected) continue
          const d = await dispatchExternalNotification({
            channel: ch,
            user: u,
            notification,
          })
          deliveries.push(d)
        }

        const nRes = await client.query(
          `
          INSERT INTO notifications (
            user_id, event_id, kind, category, title, body,
            action_label, action_to, action_primary, delivery_channels
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
          ON CONFLICT (user_id, event_id) DO NOTHING
          RETURNING *
          `,
          [
            uid,
            eventId,
            notification.kind,
            notification.category,
            notification.title,
            notification.body,
            notification.actionLabel || null,
            notification.actionTo || null,
            Boolean(notification.actionPrimary),
            JSON.stringify(deliveries),
          ],
        )
        if (nRes.rows[0]) {
          createdNotifs.push({ userId: uid, row: nRes.rows[0] })
        }
      }
    }

    return { deduplicated: false, notifications: createdNotifs, systemMessageRow }
  })

  if (outcome.deduplicated) {
    return { deduplicated: true, notificationsCount: 0 }
  }

  // Push real-time WebSocket updates after DB commit
  if (outcome.systemMessageRow && chatId) {
    const parts = await pool.query('SELECT user_id FROM chat_participants WHERE chat_id = $1', [chatId])
    const userIds = parts.rows.map((r) => r.user_id)
    wsHub.sendToUsers(userIds, {
      type: 'chat:message',
      chatId,
      message: {
        id: outcome.systemMessageRow.id,
        from: 'system',
        kind: outcome.systemMessageRow.system_kind || 'info',
        text: outcome.systemMessageRow.body,
        createdAt: outcome.systemMessageRow.created_at,
      },
    })
  }

  for (const item of outcome.notifications) {
    const unreadCount = await getUnreadNotificationsCount(item.userId)
    wsHub.sendToUser(item.userId, {
      type: 'notification:new',
      notification: formatNotificationRow(item.row),
      unreadCount,
    })
  }

  return {
    deduplicated: false,
    notificationsCount: outcome.notifications.length,
    systemMessageId: outcome.systemMessageRow?.id || null,
  }
}
