import { apiFetch } from './client'

export function mapNotificationDto(n) {
  const created = new Date(n.createdAt)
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
    id: n.id,
    kind: String(n.kind || 'SYSTEM').toLowerCase(),
    cat: String(n.category || 'SYSTEM').toLowerCase(),
    day,
    time,
    unread: Boolean(n.unread),
    title: n.title,
    text: n.body,
    action: n.action || null,
    createdAt: n.createdAt,
  }
}

export async function fetchNotifications(tab = 'all') {
  const res = await apiFetch(`/api/v1/notifications?tab=${encodeURIComponent(tab)}&limit=50`)
  return {
    notifications: (res?.items || []).map(mapNotificationDto),
    unreadCount: res?.unreadCount ?? 0,
  }
}

export function markNotificationRead(id) {
  return apiFetch(`/api/v1/notifications/${id}/read`, { method: 'PATCH' })
}

export function markAllNotificationsRead() {
  return apiFetch('/api/v1/notifications/read-all', { method: 'POST' })
}

export function fetchNotificationSettings() {
  return apiFetch('/api/v1/me/notification-settings')
}

export function saveNotificationSettings(payload) {
  return apiFetch('/api/v1/me/notification-settings', { method: 'PUT', body: payload })
}
