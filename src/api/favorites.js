import { apiFetch, hasAccessToken } from './client'

const GUEST_FAVS_KEY = 'storage-spaces-guest-favorites'

export function loadGuestFavorites() {
  try {
    const raw = localStorage.getItem(GUEST_FAVS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveGuestFavorites(ids) {
  try {
    localStorage.setItem(GUEST_FAVS_KEY, JSON.stringify(ids))
  } catch {
  }
}

export function clearGuestFavorites() {
  try {
    localStorage.removeItem(GUEST_FAVS_KEY)
  } catch {
  }
}

export async function fetchFavoriteIds() {
  const res = await apiFetch('/api/v1/me/favorites/ids')
  return res?.ids || []
}

export function fetchFavorites({ page = 1, limit = 50 } = {}) {
  return apiFetch(`/api/v1/me/favorites?page=${page}&limit=${limit}`)
}

export function addFavorite(listingId) {
  return apiFetch(`/api/v1/me/favorites/${encodeURIComponent(listingId)}`, { method: 'PUT' })
}

export function removeFavorite(listingId) {
  return apiFetch(`/api/v1/me/favorites/${encodeURIComponent(listingId)}`, { method: 'DELETE' })
}

export async function importGuestFavorites() {
  if (!hasAccessToken()) return null
  const guestIds = loadGuestFavorites()
  if (!guestIds.length) return null
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  const validIds = guestIds.filter((id) => typeof id === 'string' && uuidRegex.test(id))
  if (!validIds.length) {
    clearGuestFavorites()
    return null
  }
  const res = await apiFetch('/api/v1/me/favorites/import', {
    method: 'POST',
    body: { listingIds: validIds.slice(0, 100) },
  })
  clearGuestFavorites()
  return res
}
