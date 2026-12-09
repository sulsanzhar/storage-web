import { apiFetch } from './client'

function buildQuery(params = {}) {
  const sp = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      if (value.length > 0) sp.set(key, value.join(','))
      continue
    }
    sp.set(key, String(value))
  }
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

export function searchListings(params, { signal } = {}) {
  return apiFetch(`/api/v1/listings${buildQuery(params)}`, { signal })
}

export function fetchMapPins(params, { signal } = {}) {
  return apiFetch(`/api/v1/listings/map${buildQuery(params)}`, { signal })
}

export function fetchFacets(city = 'Almaty', { signal } = {}) {
  return apiFetch(`/api/v1/listings/facets${buildQuery({ city })}`, { signal })
}

export function fetchListingDetail(id, { signal } = {}) {
  return apiFetch(`/api/v1/listings/${encodeURIComponent(id)}`, { signal })
}

export function fetchSimilarListings(id, { signal } = {}) {
  return apiFetch(`/api/v1/listings/${encodeURIComponent(id)}/similar`, { signal })
}

export function fetchListingReviews(id, { page = 1, limit = 10 } = {}, { signal } = {}) {
  return apiFetch(`/api/v1/listings/${encodeURIComponent(id)}/reviews${buildQuery({ page, limit })}`, { signal })
}

export function createReview(payload) {
  return apiFetch('/api/v1/reviews', { method: 'POST', body: payload })
}
