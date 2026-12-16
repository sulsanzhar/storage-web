import { apiFetch } from './client'

function buildQuery(params = {}) {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'ALL') {
      sp.set(key, String(val))
    }
  })
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

export function fetchAdminStats() {
  return apiFetch('/api/v1/admin/stats')
}

export function fetchAdminUsers(params = {}) {
  return apiFetch(`/api/v1/admin/users${buildQuery(params)}`)
}

export function fetchAdminUser(id) {
  return apiFetch(`/api/v1/admin/users/${id}`)
}

export function updateAdminUser(id, payload) {
  return apiFetch(`/api/v1/admin/users/${id}`, {
    method: 'PATCH',
    body: payload,
  })
}

export function uploadAdminUserAvatar(id, file) {
  const fd = new FormData()
  fd.append('file', file)
  return apiFetch(`/api/v1/admin/users/${id}/avatar`, {
    method: 'POST',
    body: fd,
    isFormData: true,
  })
}

export function deleteAdminUserAvatar(id) {
  return apiFetch(`/api/v1/admin/users/${id}/avatar`, {
    method: 'DELETE',
  })
}

export function revokeAdminUserSession(id, sessionId) {
  return apiFetch(`/api/v1/admin/users/${id}/sessions/${sessionId}`, {
    method: 'DELETE',
  })
}

export function revokeAllAdminUserSessions(id) {
  return apiFetch(`/api/v1/admin/users/${id}/sessions`, {
    method: 'DELETE',
  })
}

export function deleteAdminUser(id) {
  return apiFetch(`/api/v1/admin/users/${id}`, {
    method: 'DELETE',
  })
}

export function fetchAdminListings(params = {}) {
  return apiFetch(`/api/v1/admin/listings${buildQuery(params)}`)
}

export function updateAdminListing(id, payload) {
  return apiFetch(`/api/v1/admin/listings/${id}`, {
    method: 'PATCH',
    body: payload,
  })
}

export function deleteAdminListing(id) {
  return apiFetch(`/api/v1/admin/listings/${id}`, {
    method: 'DELETE',
  })
}

export function retrainPriceModel() {
  return apiFetch('/api/v1/admin/price-models/retrain', {
    method: 'POST',
  })
}
