export class ApiClientError extends Error {
  constructor(status, code, message, details = null) {
    super(message || 'Ошибка запроса')
    this.status = status
    this.code = code || 'REQUEST_FAILED'
    this.details = details
  }
}

let onUnauthorizedCallback = null
export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn
}

async function request(path, options = {}) {
  const { body, headers = {}, isFormData = false, skipAuthHandler = false, ...rest } = options
  const res = await fetch(path, {
    credentials: 'include',
    headers: isFormData ? headers : { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    ...rest,
  })

  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }

  if (!res.ok) {
    if (res.status === 401 && !skipAuthHandler && onUnauthorizedCallback) {
      onUnauthorizedCallback()
    }
    const err = data?.error || {}
    throw new ApiClientError(res.status, err.code, err.message || `Ошибка ${res.status}`, err.details)
  }

  return data
}

export const api = {
  // Auth
  getProviders: () => request('/api/auth/providers', { skipAuthHandler: true }),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload, skipAuthHandler: true }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload, skipAuthHandler: true }),
  requestSms: (payload) => request('/api/auth/sms/request', { method: 'POST', body: payload, skipAuthHandler: true }),
  verifySms: (payload) => request('/api/auth/sms/verify', { method: 'POST', body: payload, skipAuthHandler: true }),
  resetPasswordConfirm: (payload) =>
    request('/api/auth/password/reset-confirm', { method: 'POST', body: payload, skipAuthHandler: true }),
  socialLogin: (provider, payload = {}) =>
    request(`/api/auth/social/${provider}`, { method: 'POST', body: payload, skipAuthHandler: true }),
  logout: (all = false) => request('/api/auth/logout', { method: 'POST', body: { all }, skipAuthHandler: true }),

  // Profile & Sessions
  getMe: () => request('/api/me', { skipAuthHandler: true }),
  updateMe: (patch) => request('/api/me', { method: 'PATCH', body: patch }),
  uploadAvatar: (file) => {
    const fd = new FormData()
    fd.append('file', file)
    return request('/api/me/avatar', { method: 'POST', body: fd, isFormData: true })
  },
  deleteAvatar: () => request('/api/me/avatar', { method: 'DELETE' }),
  requestPhoneChange: (phone, simulateError = false) =>
    request('/api/me/phone/request-change', { method: 'POST', body: { phone, simulateError } }),
  confirmPhoneChange: (phone, code) =>
    request('/api/me/phone/confirm-change', { method: 'POST', body: { phone, code } }),
  changePassword: (currentPassword, newPassword) =>
    request('/api/me/password', { method: 'PATCH', body: { currentPassword, newPassword } }),
  getSessions: () => request('/api/me/sessions'),
  revokeSession: (sessionId) => request(`/api/me/sessions/${sessionId}`, { method: 'DELETE' }),
  revokeOtherSessions: () => request('/api/me/sessions', { method: 'DELETE' }),
  deleteAccount: () => request('/api/me', { method: 'DELETE' }),

  // Chats
  getChats: (params = {}) => {
    const qs = new URLSearchParams(params).toString()
    return request(`/api/chats${qs ? `?${qs}` : ''}`)
  },
  openChat: (payload) => request('/api/chats', { method: 'POST', body: payload }),
  getChat: (chatId) => request(`/api/chats/${chatId}`),
  sendMessage: (chatId, { text = '', file = null }) => {
    if (file) {
      const fd = new FormData()
      if (text) fd.append('text', text)
      fd.append('file', file)
      return request(`/api/chats/${chatId}/messages`, { method: 'POST', body: fd, isFormData: true })
    }
    return request(`/api/chats/${chatId}/messages`, { method: 'POST', body: { text } })
  },
  markChatRead: (chatId) => request(`/api/chats/${chatId}/read`, { method: 'POST' }),
  saveDraft: (chatId, draft) => request(`/api/chats/${chatId}/draft`, { method: 'PATCH', body: { draft } }),
  archiveChat: (chatId, archived) => request(`/api/chats/${chatId}/archive`, { method: 'PATCH', body: { archived } }),
  deleteChat: (chatId) => request(`/api/chats/${chatId}`, { method: 'DELETE' }),
  reportChat: (chatId, reason, details) =>
    request(`/api/chats/${chatId}/report`, { method: 'POST', body: { reason, details } }),

  // Notifications & Settings
  getNotifications: (tab = 'all') => request(`/api/notifications?tab=${encodeURIComponent(tab)}`),
  markNotificationRead: (id) => request(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () => request('/api/notifications/read-all', { method: 'POST' }),
  getNotificationSettings: () => request('/api/me/notification-settings'),
  saveNotificationSettings: (payload) =>
    request('/api/me/notification-settings', { method: 'PUT', body: payload }),
}

export function createRealtimeClient(onEvent) {
  let ws = null
  let closed = false
  let retryTimer = null
  let pingTimer = null

  const connect = () => {
    if (closed) return
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = `${proto}//${window.location.host}/ws`
    ws = new WebSocket(url)

    ws.onopen = () => {
      pingTimer = setInterval(() => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }))
        }
      }, 25000)
    }

    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data)
        onEvent(data)
      } catch {
      }
    }

    ws.onclose = (evt) => {
      clearInterval(pingTimer)
      if (evt.code === 4001 || evt.code === 4003) {
        onEvent({ type: 'session:revoked' })
        return
      }
      if (!closed) {
        retryTimer = setTimeout(connect, 2000)
      }
    }
  }

  connect()

  return {
    sendTyping(chatId, isTyping) {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'typing', chatId, isTyping }))
      }
    },
    close() {
      closed = true
      clearTimeout(retryTimer)
      clearInterval(pingTimer)
      try {
        ws?.close()
      } catch {
      }
    },
  }
}
