// Amirzhan's module: owner wizard, media, 3D and moderation (storage-backend /api/v1).
// Built on Sanzhar's apiFetch (JWT from localStorage). Statuses come uppercase from the API
// (DRAFT, MODERATION, …) and are lower-cased here for the existing UI.
import { ApiError, apiFetch, getAccessToken } from './client'

const lower = (s) => (typeof s === 'string' ? s.toLowerCase() : s)

function normalizeListing(l) {
  if (!l) return l
  return { ...l, status: lower(l.status), owner: l.ownerUser || l.owner || null }
}

function normalize(res) {
  if (!res || typeof res !== 'object') return res
  const out = { ...res }
  if (out.listing) out.listing = normalizeListing(out.listing)
  if (Array.isArray(out.listings)) out.listings = out.listings.map(normalizeListing)
  if (out.listingStatus) out.listingStatus = lower(out.listingStatus)
  return out
}

/** multipart upload — apiFetch only sends JSON. Same error shape as apiFetch. */
async function upload(path, formData) {
  const token = getAccessToken()
  const res = await fetch(path, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(res.status, json?.code || 'HTTP_ERROR', json?.message || `Request failed with status ${res.status}`, json?.details ?? null)
  }
  return json
}

const BASE = '/api/v1'

export const listingsApi = {
  getOwnerListings: () => apiFetch(`${BASE}/owner/listings`).then(normalize),
  getOwnerListing: (id) => apiFetch(`${BASE}/owner/listings/${id}`).then(normalize),
  getOwnerPreview: (id) => apiFetch(`${BASE}/owner/listings/${id}/preview`),
  // A new draft has no photos yet: send only form + step (the API rejects unknown fields).
  createListing: ({ form, currentStep } = {}) =>
    apiFetch(`${BASE}/owner/listings`, { method: 'POST', body: { form, currentStep } }).then(normalize),
  updateListing: (id, payload) => apiFetch(`${BASE}/owner/listings/${id}`, { method: 'PATCH', body: payload }).then(normalize),
  submitListing: (id, confirmRights) =>
    apiFetch(`${BASE}/owner/listings/${id}/submit`, { method: 'POST', body: { confirmRights } }).then(normalize),
  hideListing: (id) => apiFetch(`${BASE}/owner/listings/${id}/hide`, { method: 'POST' }).then(normalize),
  republishListing: (id) => apiFetch(`${BASE}/owner/listings/${id}/publish`, { method: 'POST' }).then(normalize),
  deleteListing: (id) => apiFetch(`${BASE}/owner/listings/${id}`, { method: 'DELETE' }),
  generateRoom3d: (payload, signal) => apiFetch(`${BASE}/room3d`, { method: 'POST', body: payload, signal }).then(normalize),

  /** purpose: listing | review | assistant | avatar | chat. Returns a permanent { mediaId, url }. */
  uploadMedia: (file, { purpose = 'listing', scope, listingId, replaceMediaId, name } = {}) => {
    const fd = new FormData()
    fd.append('purpose', scope || purpose)
    if (listingId) fd.append('listingId', listingId)
    if (replaceMediaId) fd.append('replaceMediaId', replaceMediaId)
    fd.append('file', file, name || file.name || 'photo.jpg')
    return upload(`${BASE}/media`, fd).then(normalize)
  },
  deleteMedia: (mediaId) => apiFetch(`${BASE}/media/${mediaId}`, { method: 'DELETE' }),

  getModerationQueue: (status = 'moderation') =>
    apiFetch(`${BASE}/moderation/queue?status=${String(status).toUpperCase()}`).then(normalize),
  getModerationPreview: (id) => apiFetch(`${BASE}/moderation/${id}/preview`),
  decideModeration: (id, payload) =>
    apiFetch(`${BASE}/moderation/${id}/decision`, { method: 'POST', body: payload }).then(normalize),
}

/** Role from the JWT payload (for showing the moderator link). Not a security check — the API enforces it. */
export function currentRoleFromToken() {
  try {
    const token = getAccessToken()
    if (!token) return null
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload.role || null
  } catch {
    return null
  }
}
