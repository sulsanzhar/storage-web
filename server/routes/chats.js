import crypto from 'node:crypto'
import { Router } from 'express'
import multer from 'multer'
import { pool, withTransaction } from '../db/pool.js'
import { ApiError, asyncHandler } from '../lib/errors.js'
import { saveMediaFile } from '../lib/mediaAdapter.js'
import { maskPhone } from '../lib/phone.js'
import { requireAuth } from '../middleware/auth.js'
import { emitDomainEvent } from '../services/events.js'
import { wsHub } from '../ws/hub.js'

const router = Router()
const attachUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
})

const DEFAULT_OWNER_USER_ID = '22222222-2222-4222-8222-222222222222'
const SUPPORT_USER_ID = '55555555-5555-4555-8555-555555555555'

router.use(requireAuth)

function formatClock(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const now = new Date()
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  if (sameDay) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`
}

function formatSeen(lastSeenAt) {
  if (!lastSeenAt) return 'не в сети'
  const diffMin = Math.floor((Date.now() - new Date(lastSeenAt).getTime()) / 60000)
  if (diffMin < 2) return 'был(а) только что'
  if (diffMin < 60) return `был(а) ${diffMin} мин назад`
  return `был(а) ${formatClock(lastSeenAt)}`
}

function shortDisplayName(fullName = '') {
  const parts = String(fullName).trim().split(/\s+/)
  if (parts.length <= 1) return fullName
  return `${parts[0]} ${parts[1][0]}.`
}

function formatMessage(row, viewerId, peerLastReadAt) {
  if (row.sender_type === 'system') {
    return {
      id: row.id,
      from: 'system',
      kind: row.system_kind || 'info',
      text: row.body,
      time: formatClock(row.created_at),
      createdAt: row.created_at,
    }
  }
  const mine = row.sender_user_id === viewerId
  const isRead =
    mine &&
    peerLastReadAt &&
    new Date(row.created_at).getTime() <= new Date(peerLastReadAt).getTime()

  const isImg = Boolean(row.attachment_media_id && row.attachment_mime?.startsWith('image/'))
  return {
    id: row.id,
    from: mine ? 'me' : 'them',
    senderUserId: row.sender_user_id,
    text: row.body,
    img: isImg ? `/api/media/${row.attachment_media_id}` : null,
    attachment: row.attachment_media_id
      ? {
          mediaId: row.attachment_media_id,
          url: `/api/media/${row.attachment_media_id}`,
          name: row.attachment_name,
          mimeType: row.attachment_mime,
          size: Number(row.attachment_size || 0),
          isImage: isImg,
        }
      : null,
    time: formatClock(row.created_at),
    status: mine ? (isRead ? 'read' : 'sent') : undefined,
    createdAt: row.created_at,
  }
}

async function assertParticipant(chatId, userId) {
  const res = await pool.query(
    `
    SELECT cp.*, c.kind, c.listing_id, c.booking_id, c.listing_snapshot, c.updated_at
    FROM chat_participants cp
    JOIN chats c ON c.id = cp.chat_id
    WHERE cp.chat_id = $1 AND cp.user_id = $2
    `,
    [chatId, userId],
  )
  if (res.rowCount === 0) {
    throw new ApiError(403, 'FORBIDDEN', 'У вас нет доступа к этому диалогу')
  }
  return res.rows[0]
}

async function buildChatPayload(chatId, viewerId) {
  const selfPart = await assertParticipant(chatId, viewerId)
  const peerRes = await pool.query(
    `
    SELECT cp.user_id, cp.participant_role, cp.last_read_at,
           u.name, u.phone, u.avatar_url, u.role, u.last_seen_at
    FROM chat_participants cp
    JOIN users u ON u.id = cp.user_id
    WHERE cp.chat_id = $1 AND cp.user_id <> $2
    LIMIT 1
    `,
    [chatId, viewerId],
  )
  const peer = peerRes.rows[0]

  const msgsRes = await pool.query(
    `
    SELECT * FROM messages
    WHERE chat_id = $1
    ORDER BY created_at ASC
    `,
    [chatId],
  )

  const unreadCount = msgsRes.rows.filter(
    (m) =>
      m.sender_type === 'user' &&
      m.sender_user_id !== viewerId &&
      (!selfPart.last_read_at || new Date(m.created_at) > new Date(selfPart.last_read_at)),
  ).length

  const snap = selfPart.listing_snapshot || {}
  const lastMsg = msgsRes.rows.at(-1)
  const isSupport = selfPart.kind === 'support'
  const peerOnline = peer ? (isSupport ? true : wsHub.isUserOnline(peer.user_id)) : false
  const roleMap = { owner: 'Владелец', renter: 'Арендатор', support: 'Поддержка', moderator: 'Модератор' }

  return {
    id: chatId,
    kind: selfPart.kind,
    support: isSupport,
    peerUserId: peer?.user_id || null,
    name: isSupport ? 'Служба поддержки' : peer ? shortDisplayName(peer.name) : 'Пользователь',
    fullName: peer?.name || 'Пользователь',
    subtitle: isSupport ? 'Storage Spaces' : null,
    role: roleMap[peer?.participant_role] || 'Собеседник',
    online: peerOnline,
    seen: isSupport ? 'отвечаем с 9:00 до 21:00' : formatSeen(peer?.last_seen_at),
    photo: peer?.avatar_url || null,
    phone: peer?.phone ? (isSupport ? '+7 700 000 00 00' : maskPhone(peer.phone)) : null,
    tel: peer?.phone || null,
    listingId: selfPart.listing_id ? (Number.isNaN(Number(selfPart.listing_id)) ? selfPart.listing_id : Number(selfPart.listing_id)) : null,
    bookingId: selfPart.booking_id || null,
    title: snap.title || null,
    address: snap.address || null,
    price: snap.price || null,
    img: snap.img || null,
    booking: snap.booking || null,
    archived: selfPart.archived,
    draft: selfPart.draft || '',
    unread: unreadCount,
    time: formatClock(lastMsg?.created_at || selfPart.updated_at),
    tone: isSupport ? 'indigo' : peer?.participant_role === 'owner' ? 'blue' : 'violet',
    messages: msgsRes.rows.map((m) => formatMessage(m, viewerId, peer?.last_read_at)),
  }
}

// GET /api/chats
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { q = '', tab = 'all' } = req.query
    const rows = await pool.query(
      `
      SELECT cp.chat_id
      FROM chat_participants cp
      JOIN chats c ON c.id = cp.chat_id
      WHERE cp.user_id = $1 AND cp.deleted_for_user_at IS NULL
      ORDER BY c.updated_at DESC
      `,
      [req.user.id],
    )

    const chats = []
    for (const r of rows.rows) {
      chats.push(await buildChatPayload(r.chat_id, req.user.id))
    }

    const queryLower = String(q).trim().toLowerCase()
    const filtered = chats.filter((c) => {
      if (tab === 'archive' && !c.archived) return false
      if (tab !== 'archive' && tab !== 'all_including_archive' && c.archived) return false
      if (tab === 'unread' && c.unread === 0) return false
      if (!queryLower) return true
      const hay = `${c.name} ${c.fullName} ${c.title || ''} ${c.messages.map((m) => m.text || '').join(' ')}`.toLowerCase()
      return hay.includes(queryLower)
    })

    const unreadTotal = chats.filter((c) => !c.archived).reduce((sum, c) => sum + c.unread, 0)
    res.json({ chats: filtered, unreadTotal })
  }),
)

// POST /api/chats (open or resume listing/booking chat or support chat)
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { kind = 'listing', listingId, bookingId = null, ownerUserId, listingSnapshot = null } = req.body || {}

    if (kind === 'support') {
      const existing = await pool.query(
        `
        SELECT c.id FROM chats c
        JOIN chat_participants cp ON cp.chat_id = c.id
        WHERE c.kind = 'support' AND cp.user_id = $1
        LIMIT 1
        `,
        [req.user.id],
      )
      if (existing.rowCount > 0) {
        const chatId = existing.rows[0].id
        await pool.query(
          'UPDATE chat_participants SET deleted_for_user_at = NULL, archived = FALSE WHERE chat_id = $1 AND user_id = $2',
          [chatId, req.user.id],
        )
        return res.json({ chat: await buildChatPayload(chatId, req.user.id) })
      }

      const chatId = await withTransaction(async (client) => {
        const cRes = await client.query(`INSERT INTO chats (kind) VALUES ('support') RETURNING id`)
        const id = cRes.rows[0].id
        await client.query(
          `INSERT INTO chat_participants (chat_id, user_id, participant_role) VALUES ($1, $2, 'renter'), ($1, $3, 'support')`,
          [id, req.user.id, SUPPORT_USER_ID],
        )
        await client.query(
          `INSERT INTO messages (chat_id, sender_user_id, sender_type, body) VALUES ($1, $2, 'user', 'Здравствуйте! Чем можем помочь?')`,
          [id, SUPPORT_USER_ID],
        )
        return id
      })
      return res.status(201).json({ chat: await buildChatPayload(chatId, req.user.id) })
    }

    if (!listingId) {
      throw new ApiError(400, 'LISTING_ID_REQUIRED', 'Укажите listingId для открытия диалога')
    }

    // Resolve target owner (fallback to seeded owner Erlan for demo catalog listings)
    let peerId = ownerUserId || DEFAULT_OWNER_USER_ID
    if (peerId === req.user.id) {
      // If the owner opens a chat on their own demo listing, pair with the other seeded account for testing
      peerId =
        req.user.id === DEFAULT_OWNER_USER_ID
          ? '11111111-1111-4111-8111-111111111111'
          : DEFAULT_OWNER_USER_ID
    }

    const peerCheck = await pool.query('SELECT id FROM users WHERE id = $1 AND deleted_at IS NULL', [peerId])
    if (peerCheck.rowCount === 0) {
      throw new ApiError(404, 'OWNER_NOT_FOUND', 'Владелец объявления не найден')
    }

    // Find existing chat for same listing + pair (+ optional booking)
    const existing = await pool.query(
      `
      SELECT c.id FROM chats c
      JOIN chat_participants p1 ON p1.chat_id = c.id AND p1.user_id = $1
      JOIN chat_participants p2 ON p2.chat_id = c.id AND p2.user_id = $2
      WHERE c.kind = 'listing' AND c.listing_id = $3
      ORDER BY c.updated_at DESC
      LIMIT 1
      `,
      [req.user.id, peerId, String(listingId)],
    )

    if (existing.rowCount > 0) {
      const chatId = existing.rows[0].id
      await pool.query(
        'UPDATE chat_participants SET deleted_for_user_at = NULL WHERE chat_id = $1 AND user_id = $2',
        [chatId, req.user.id],
      )
      if (bookingId || listingSnapshot) {
        await pool.query(
          `
          UPDATE chats
          SET booking_id = COALESCE($1, booking_id),
              listing_snapshot = COALESCE($2::jsonb, listing_snapshot),
              updated_at = NOW()
          WHERE id = $3
          `,
          [bookingId, listingSnapshot ? JSON.stringify(listingSnapshot) : null, chatId],
        )
      }
      return res.json({ chat: await buildChatPayload(chatId, req.user.id) })
    }

    const chatId = await withTransaction(async (client) => {
      const cRes = await client.query(
        `
        INSERT INTO chats (kind, listing_id, booking_id, listing_snapshot)
        VALUES ('listing', $1, $2, $3::jsonb)
        RETURNING id
        `,
        [String(listingId), bookingId, listingSnapshot ? JSON.stringify(listingSnapshot) : null],
      )
      const id = cRes.rows[0].id
      await client.query(
        `
        INSERT INTO chat_participants (chat_id, user_id, participant_role)
        VALUES ($1, $2, 'renter'), ($1, $3, 'owner')
        `,
        [id, req.user.id, peerId],
      )
      const title = listingSnapshot?.title ? ` «${listingSnapshot.title}»` : ''
      await client.query(
        `
        INSERT INTO messages (chat_id, sender_user_id, sender_type, system_kind, body)
        VALUES ($1, NULL, 'system', 'info', $2)
        `,
        [id, `Вы начали диалог по объявлению${title}`],
      )
      return id
    })

    res.status(201).json({ chat: await buildChatPayload(chatId, req.user.id) })
  }),
)

// GET /api/chats/:id (strictly participant-only!)
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const chat = await buildChatPayload(req.params.id, req.user.id)
    res.json({ chat })
  }),
)

// POST /api/chats/:id/messages (JSON or multipart with file <= 20 MB)
router.post(
  '/:id/messages',
  attachUpload.single('file'),
  asyncHandler(async (req, res) => {
    const chatId = req.params.id
    await assertParticipant(chatId, req.user.id)

    const text = String(req.body?.text || '').trim()
    let mediaInfo = null

    if (req.file) {
      mediaInfo = await saveMediaFile({
        ownerUserId: req.user.id,
        scope: 'chat_attachment',
        visibility: 'private',
        chatId,
        file: req.file,
      })
    } else if (req.body?.attachmentMediaId) {
      const mRes = await pool.query('SELECT * FROM media_files WHERE id = $1', [req.body.attachmentMediaId])
      const m = mRes.rows[0]
      if (!m) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Вложение не найдено')
      if (m.owner_user_id !== req.user.id) {
        throw new ApiError(403, 'FORBIDDEN', 'Нельзя прикрепить чужое вложение')
      }
      await pool.query('UPDATE media_files SET chat_id = $1 WHERE id = $2', [chatId, m.id])
      mediaInfo = {
        mediaId: m.id,
        name: m.original_name,
        mimeType: m.mime_type,
        size: Number(m.size_bytes),
      }
    }

    if (!text && !mediaInfo) {
      throw new ApiError(400, 'EMPTY_MESSAGE', 'Введите текст сообщения или прикрепите файл')
    }

    const { msgRow, peerIds } = await withTransaction(async (client) => {
      const mRes = await client.query(
        `
        INSERT INTO messages (
          chat_id, sender_user_id, sender_type, body,
          attachment_media_id, attachment_name, attachment_mime, attachment_size
        )
        VALUES ($1, $2, 'user', $3, $4, $5, $6, $7)
        RETURNING *
        `,
        [
          chatId,
          req.user.id,
          text,
          mediaInfo?.mediaId || null,
          mediaInfo?.name || null,
          mediaInfo?.mimeType || null,
          mediaInfo?.size || null,
        ],
      )

      // Restore chat visibility for all participants & clear sender draft
      await client.query(
        `UPDATE chat_participants SET deleted_for_user_at = NULL WHERE chat_id = $1`,
        [chatId],
      )
      await client.query(
        `UPDATE chat_participants SET draft = '', last_read_at = NOW(), last_read_message_id = $1 WHERE chat_id = $2 AND user_id = $3`,
        [mRes.rows[0].id, chatId, req.user.id],
      )
      await client.query('UPDATE chats SET updated_at = NOW() WHERE id = $1', [chatId])

      const peers = await client.query(
        'SELECT user_id FROM chat_participants WHERE chat_id = $1 AND user_id <> $2',
        [chatId, req.user.id],
      )
      return { msgRow: mRes.rows[0], peerIds: peers.rows.map((r) => r.user_id) }
    })

    // Broadcast real-time message to sender (other tabs) and recipients
    wsHub.sendToUser(req.user.id, {
      type: 'chat:message',
      chatId,
      message: formatMessage(msgRow, req.user.id, null),
    })

    for (const peerId of peerIds) {
      wsHub.sendToUser(peerId, {
        type: 'chat:message',
        chatId,
        message: formatMessage(msgRow, peerId, null),
      })
    }

    // Create notification for recipients via idempotent domain event bus
    if (peerIds.length > 0) {
      const snippet = text || (mediaInfo?.mimeType?.startsWith('image/') ? 'Фото' : `Файл: ${mediaInfo?.name}`)
      await emitDomainEvent({
        eventId: `chat-msg:${msgRow.id}`,
        eventType: 'chat.message.created',
        sourceModule: 'ramzat',
        targetUserIds: peerIds,
        notification: {
          kind: 'message',
          category: 'messages',
          title: `Новое сообщение от ${shortDisplayName(req.user.name)}`,
          body: `«${snippet.slice(0, 120)}»`,
          actionLabel: 'Открыть чат',
          actionTo: `/messages?chat=${chatId}`,
          actionPrimary: false,
        },
        payload: { chatId, messageId: msgRow.id, senderUserId: req.user.id },
      })
    }

    res.status(201).json({
      message: formatMessage(msgRow, req.user.id, null),
    })
  }),
)

// POST /api/chats/:id/read
router.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const chatId = req.params.id
    await assertParticipant(chatId, req.user.id)

    const lastMsg = await pool.query(
      'SELECT id FROM messages WHERE chat_id = $1 ORDER BY created_at DESC LIMIT 1',
      [chatId],
    )
    const lastId = lastMsg.rows[0]?.id || null
    const now = new Date()

    await pool.query(
      `
      UPDATE chat_participants
      SET last_read_at = $1, last_read_message_id = $2
      WHERE chat_id = $3 AND user_id = $4
      `,
      [now, lastId, chatId, req.user.id],
    )

    const peers = await pool.query(
      'SELECT user_id FROM chat_participants WHERE chat_id = $1 AND user_id <> $2',
      [chatId, req.user.id],
    )
    wsHub.sendToUsers(
      peers.rows.map((r) => r.user_id),
      {
        type: 'chat:read',
        chatId,
        readerUserId: req.user.id,
        readAt: now.toISOString(),
      },
    )

    res.json({ ok: true, readAt: now.toISOString() })
  }),
)

// PATCH /api/chats/:id/draft
router.patch(
  '/:id/draft',
  asyncHandler(async (req, res) => {
    const chatId = req.params.id
    await assertParticipant(chatId, req.user.id)
    const draft = String(req.body?.draft ?? '').slice(0, 4000)

    await pool.query(
      'UPDATE chat_participants SET draft = $1 WHERE chat_id = $2 AND user_id = $3',
      [draft, chatId, req.user.id],
    )
    res.json({ ok: true, draft })
  }),
)

// PATCH /api/chats/:id/archive
router.patch(
  '/:id/archive',
  asyncHandler(async (req, res) => {
    const chatId = req.params.id
    await assertParticipant(chatId, req.user.id)
    const archived = Boolean(req.body?.archived)

    await pool.query(
      'UPDATE chat_participants SET archived = $1 WHERE chat_id = $2 AND user_id = $3',
      [archived, chatId, req.user.id],
    )
    res.json({ ok: true, archived })
  }),
)

// DELETE /api/chats/:id (delete for current user only)
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const chatId = req.params.id
    await assertParticipant(chatId, req.user.id)

    await pool.query(
      'UPDATE chat_participants SET deleted_for_user_at = NOW(), draft = \'\' WHERE chat_id = $1 AND user_id = $2',
      [chatId, req.user.id],
    )
    res.json({ ok: true })
  }),
)

// POST /api/chats/:id/report
router.post(
  '/:id/report',
  asyncHandler(async (req, res) => {
    const chatId = req.params.id
    await assertParticipant(chatId, req.user.id)
    const reason = String(req.body?.reason || 'Жалоба на собеседника').trim().slice(0, 300)
    const details = req.body?.details ? String(req.body.details).trim().slice(0, 2000) : null

    const rep = await pool.query(
      `
      INSERT INTO chat_reports (chat_id, reporter_user_id, reason, details)
      VALUES ($1, $2, $3, $4)
      RETURNING id, status, created_at
      `,
      [chatId, req.user.id, reason, details],
    )

    // Notify moderators
    const mods = await pool.query(`SELECT id FROM users WHERE role = 'moderator' AND deleted_at IS NULL`)
    if (mods.rowCount > 0) {
      await emitDomainEvent({
        eventId: `chat-report:${rep.rows[0].id || crypto.randomUUID()}`,
        eventType: 'chat.reported',
        sourceModule: 'ramzat',
        targetUserIds: mods.rows.map((m) => m.id),
        notification: {
          kind: 'system',
          category: 'messages',
          title: 'Новая жалоба в чате',
          body: `${req.user.name}: ${reason}`,
          actionLabel: 'Открыть',
          actionTo: '/messages',
        },
      })
    }

    res.status(201).json({ report: rep.rows[0] })
  }),
)

export default router
