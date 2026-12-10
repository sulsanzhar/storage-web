import { apiFetch } from './client'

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

export function mapMessageDto(m) {
  return {
    id: m.id,
    from: m.from,
    kind: m.systemKind ? String(m.systemKind).toLowerCase() : undefined,
    text: m.text || '',
    img: m.attachment?.isImage ? m.attachment.url : null,
    attachment: m.attachment || null,
    status: m.status,
    time: formatClock(m.createdAt),
    createdAt: m.createdAt,
  }
}

export function mapChatDto(c) {
  const snap = c.listingSnapshot || {}
  const isSupport = c.kind === 'SUPPORT'
  const msgs = (c.messages || []).map(mapMessageDto)
  const last = msgs.at(-1)
  return {
    id: c.id,
    kind: c.kind,
    support: isSupport,
    peerUserId: c.peerUserId,
    name: isSupport ? 'Служба поддержки' : c.peerName || 'Собеседник',
    subtitle: isSupport ? 'Storage Spaces' : null,
    role: isSupport ? 'Поддержка' : 'Собеседник',
    photo: c.peerAvatarUrl || null,
    online: Boolean(c.peerOnline),
    seen: isSupport ? 'отвечаем с 9:00 до 21:00' : c.peerLastSeenAt ? `был(а) ${formatClock(c.peerLastSeenAt)}` : 'не в сети',
    listingId: c.listingId,
    bookingId: c.bookingId,
    title: snap.title || null,
    address: snap.address || null,
    price: snap.price || null,
    img: snap.img || null,
    booking: snap.booking || null,
    archived: Boolean(c.archived),
    draft: c.draft || '',
    unread: Number(c.unread || 0),
    time: last?.time || formatClock(c.updatedAt),
    tone: isSupport ? 'indigo' : 'blue',
    messages: msgs,
  }
}

export async function fetchChats(tab = 'all_including_archive') {
  const res = await apiFetch(`/api/v1/chats?tab=${encodeURIComponent(tab)}`)
  return {
    chats: (res?.items || []).map(mapChatDto),
    unreadTotal: res?.unreadTotal ?? 0,
  }
}

export async function openChat(payload) {
  const res = await apiFetch('/api/v1/chats', { method: 'POST', body: payload })
  return mapChatDto(res)
}

export async function sendMessage(chatId, { text = '', file = null }) {
  if (file) {
    const fd = new FormData()
    if (text) fd.append('text', text)
    fd.append('file', file)
    const m = await apiFetch(`/api/v1/chats/${chatId}/messages`, {
      method: 'POST',
      body: fd,
      isFormData: true,
    })
    return mapMessageDto(m)
  }
  const m = await apiFetch(`/api/v1/chats/${chatId}/messages`, {
    method: 'POST',
    body: { text },
  })
  return mapMessageDto(m)
}

export function markChatRead(chatId) {
  return apiFetch(`/api/v1/chats/${chatId}/read`, { method: 'POST' })
}

export function sendChatTyping(chatId, isTyping) {
  return apiFetch(`/api/v1/chats/${chatId}/typing`, { method: 'POST', body: { isTyping } })
}

export function saveChatDraft(chatId, draft) {
  return apiFetch(`/api/v1/chats/${chatId}/draft`, { method: 'PATCH', body: { draft } })
}

export function archiveChat(chatId, archived) {
  return apiFetch(`/api/v1/chats/${chatId}/archive`, { method: 'PATCH', body: { archived } })
}

export function deleteChat(chatId) {
  return apiFetch(`/api/v1/chats/${chatId}`, { method: 'DELETE' })
}

export function reportChat(chatId, reason, details) {
  return apiFetch(`/api/v1/chats/${chatId}/report`, {
    method: 'POST',
    body: { reason, ...(details ? { details } : {}) },
  })
}
