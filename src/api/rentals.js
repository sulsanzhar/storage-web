import { apiFetch } from './client'

export function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ''))
}

export function fetchListingAvailability(listingId, { startDate, months } = {}) {
  const sp = new URLSearchParams()
  if (startDate) sp.set('startDate', startDate)
  if (months) sp.set('months', String(months))
  const qs = sp.toString()
  return apiFetch(`/api/v1/listings/${encodeURIComponent(listingId)}/availability${qs ? `?${qs}` : ''}`)
}

export function createQuote(payload, { signal } = {}) {
  return apiFetch('/api/v1/quotes', { method: 'POST', body: payload, signal })
}

export function createBooking(payload) {
  return apiFetch('/api/v1/bookings', { method: 'POST', body: payload })
}

export function decideBooking(bookingId, decision, note) {
  return apiFetch(`/api/v1/bookings/${encodeURIComponent(bookingId)}/decision`, {
    method: 'POST',
    body: { decision, note },
  })
}

export function fetchMyBookings() {
  return apiFetch('/api/v1/me/bookings')
}

export function fetchOwnerBookingRequests() {
  return apiFetch('/api/v1/me/booking-requests')
}

export function processPayment(payload) {
  return apiFetch('/api/v1/payments', { method: 'POST', body: payload })
}

export function fetchMyRentals() {
  return apiFetch('/api/v1/me/rentals')
}

export function fetchRentalById(id) {
  return apiFetch(`/api/v1/rentals/${encodeURIComponent(id)}`)
}

export function fetchRentalReceipt(id) {
  return apiFetch(`/api/v1/rentals/${encodeURIComponent(id)}/receipt`)
}

export function toggleRentalAutoRenew(id, autoRenew) {
  return apiFetch(`/api/v1/rentals/${encodeURIComponent(id)}/auto-renew`, {
    method: 'PATCH',
    body: { autoRenew },
  })
}

export function extendRental(id, months = 1) {
  return apiFetch(`/api/v1/rentals/${encodeURIComponent(id)}/extend`, {
    method: 'POST',
    body: { months },
  })
}

export function fetchPayoutMethods() {
  return apiFetch('/api/v1/me/payout-methods')
}

export function addPayoutMethod(payload) {
  return apiFetch('/api/v1/me/payout-methods', { method: 'POST', body: payload })
}

export function setDefaultPayoutMethod(id) {
  return apiFetch(`/api/v1/me/payout-methods/${encodeURIComponent(id)}/default`, { method: 'PATCH' })
}

export function deletePayoutMethod(id) {
  return apiFetch(`/api/v1/me/payout-methods/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function fetchOwnerPayouts() {
  return apiFetch('/api/v1/me/payouts')
}
