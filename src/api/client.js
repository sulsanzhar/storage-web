const ACCESS_TOKEN_KEY = 'storage-spaces-access-token'
const REFRESH_TOKEN_KEY = 'storage-spaces-refresh-token'
const TOKEN_KEYS = [ACCESS_TOKEN_KEY, 'accessToken', 'token']

let onUnauthorizedCallback = null
let refreshInFlight = null

export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn
}

export function getAccessToken() {
  try {
    for (const key of TOKEN_KEYS) {
      const val = localStorage.getItem(key)
      if (val) return val
    }
    const rawUser = localStorage.getItem('storage-spaces-user')
    if (rawUser) {
      const parsed = JSON.parse(rawUser)
      if (parsed?.accessToken) return parsed.accessToken
    }
  } catch {
  }
  return null
}

export function getRefreshToken() {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY) || null
  } catch {
    return null
  }
}

export function setTokens({ accessToken, refreshToken }) {
  try {
    if (accessToken) localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
  } catch {
  }
}

export function clearTokens() {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
    localStorage.removeItem('storage-spaces-user')
  } catch {
  }
}

export function hasAccessToken() {
  return Boolean(getAccessToken())
}

export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message || `HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = code || 'UNKNOWN_ERROR'
    this.details = details
  }
}

async function tryRefreshTokens() {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return false

  if (!refreshInFlight) {
    refreshInFlight = fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res) => {
        if (!res.ok) return false
        const data = await res.json().catch(() => null)
        if (!data?.accessToken) return false
        setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken })
        return true
      })
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null
      })
  }
  return refreshInFlight
}

export async function apiFetch(
  path,
  { method = 'GET', body, headers = {}, signal, isFormData = false, skipAuthHandler = false, _retried = false } = {},
) {
  const token = getAccessToken()
  const finalHeaders = { ...headers }
  if (body !== undefined && !isFormData && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json'
  }
  if (token && !finalHeaders.Authorization) {
    finalHeaders.Authorization = `Bearer ${token}`
  }

  const res = await fetch(path, {
    method,
    headers: finalHeaders,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    signal,
  })

  if (res.status === 204) return null

  const json = await res.json().catch(() => null)
  if (!res.ok) {
    const code = json?.code || 'HTTP_ERROR'
    if (res.status === 401 && !skipAuthHandler) {
      if (!_retried && code !== 'AUTH_SESSION_REVOKED' && (await tryRefreshTokens())) {
        return apiFetch(path, { method, body, headers, signal, isFormData, skipAuthHandler, _retried: true })
      }
      clearTokens()
      onUnauthorizedCallback?.()
    }
    throw new ApiError(
      res.status,
      code,
      json?.message || `Request failed with status ${res.status}`,
      json?.details ?? null,
    )
  }

  return json
}

export async function fetchProtectedBlobUrl(url, _retried = false) {
  const token = getAccessToken()
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (res.status === 401) {
    const errJson = await res.clone().json().catch(() => null)
    const code = errJson?.code || 'HTTP_ERROR'
    if (!_retried && code !== 'AUTH_SESSION_REVOKED' && (await tryRefreshTokens())) {
      return fetchProtectedBlobUrl(url, true)
    }
    clearTokens()
    onUnauthorizedCallback?.()
    throw new ApiError(res.status, code, errJson?.message || 'Session expired')
  }
  if (!res.ok) throw new ApiError(res.status, 'MEDIA_FETCH_FAILED', 'Failed to load media')
  const blob = await res.blob()
  return URL.createObjectURL(blob)
}

/**
 * Authenticated SSE stream reader for NestJS GET /api/v1/realtime/stream.
 * Uses fetch streaming so Authorization: Bearer header is sent securely.
 */
export function createRealtimeStream(onEvent) {
  let closed = false
  let controller = null
  let retryTimer = null

  const connect = async () => {
    if (closed) return
    const token = getAccessToken()
    if (!token) return

    controller = new AbortController()
    try {
      const res = await fetch('/api/v1/realtime/stream', {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
        },
        signal: controller.signal,
      })

      if (res.status === 401) {
        const errJson = await res.json().catch(() => null)
        if (errJson?.code !== 'AUTH_SESSION_REVOKED' && (await tryRefreshTokens())) {
          if (!closed) retryTimer = setTimeout(connect, 100)
          return
        }
        onEvent({ type: 'session:revoked' })
        return
      }
      if (!res.ok || !res.body) {
        if (!closed) retryTimer = setTimeout(connect, 3000)
        return
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (!closed) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const chunks = buffer.split('\n\n')
        buffer = chunks.pop() || ''

        for (const chunk of chunks) {
          const dataLines = chunk
            .split('\n')
            .filter((l) => l.startsWith('data:'))
            .map((l) => l.slice(5).trim())
          if (!dataLines.length) continue
          try {
            const parsed = JSON.parse(dataLines.join('\n'))
            if (parsed?.type) onEvent(parsed)
          } catch {
          }
        }
      }
    } catch {
    }

    if (!closed) {
      retryTimer = setTimeout(connect, 2500)
    }
  }

  void connect()

  return {
    close() {
      closed = true
      clearTimeout(retryTimer)
      try {
        controller?.abort()
      } catch {
      }
    },
  }
}
