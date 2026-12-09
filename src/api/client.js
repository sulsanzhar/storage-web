const TOKEN_KEYS = ['storage-spaces-access-token', 'accessToken', 'token']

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

export async function apiFetch(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const token = getAccessToken()
  const finalHeaders = { ...headers }
  if (body !== undefined && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json'
  }
  if (token && !finalHeaders.Authorization) {
    finalHeaders.Authorization = `Bearer ${token}`
  }

  const res = await fetch(path, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  })

  if (res.status === 204) return null

  const json = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(
      res.status,
      json?.code || 'HTTP_ERROR',
      json?.message || `Request failed with status ${res.status}`,
      json?.details ?? null,
    )
  }

  return json
}
