import { apiFetch, clearTokens, getRefreshToken, setTokens } from './client'

export function toE164(raw) {
  let d = String(raw || '').replace(/\D/g, '')
  if (d.length === 10) d = `7${d}`
  if (d.length === 11 && d.startsWith('8')) d = `7${d.slice(1)}`
  return d.length === 11 ? `+${d}` : ''
}

export function formatPhoneUi(e164) {
  const norm = toE164(e164)
  if (!norm) return String(e164 || '')
  const d = norm.slice(2)
  return `+7 (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6, 8)}-${d.slice(8, 10)}`
}

const CITY_EN_TO_RU = {
  Almaty: 'Алматы',
  Astana: 'Астана',
  Shymkent: 'Шымкент',
}

export function mapUserDto(u) {
  if (!u) return null
  const name = [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || u.email || 'Пользователь'
  const roleLabel = u.role === 'MODERATOR' ? 'Модератор' : u.role === 'ADMIN' ? 'Администратор' : 'Арендатор'
  const rawCity = u.city || 'Алматы'
  return {
    id: u.id,
    name,
    firstName: u.firstName || '',
    lastName: u.lastName || '',
    email: u.email || '',
    phone: u.phone ? formatPhoneUi(u.phone) : '',
    phoneRaw: u.phone || '',
    phoneVerified: Boolean(u.phoneVerified),
    city: CITY_EN_TO_RU[rawCity] || rawCity,
    photo: u.avatarUrl || null,
    role: roleLabel,
    systemRole: u.role || 'USER',
    rating: 4.9,
    createdAt: u.createdAt,
  }
}

function handleAuthResult(res) {
  if (res?.accessToken) {
    setTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken })
  }
  return mapUserDto(res?.user)
}

export async function registerByPhone({ name, phone, password, agreeTerms, city }) {
  const parts = String(name || '').trim().split(/\s+/)
  const firstName = parts[0] || ''
  const lastName = parts.slice(1).join(' ') || parts[0] || ''
  const res = await apiFetch('/api/v1/auth/register-phone', {
    method: 'POST',
    body: {
      phone: toE164(phone),
      password,
      firstName,
      lastName,
      termsAccepted: Boolean(agreeTerms),
      ...(city ? { city } : {}),
    },
    skipAuthHandler: true,
  })
  return handleAuthResult(res)
}

export async function loginByPhone({ phone, password }) {
  const res = await apiFetch('/api/v1/auth/login-phone', {
    method: 'POST',
    body: { phone: toE164(phone), password },
    skipAuthHandler: true,
  })
  return handleAuthResult(res)
}

export async function loginByEmail({ email, password }) {
  const res = await apiFetch('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
    skipAuthHandler: true,
  })
  return handleAuthResult(res)
}

export function requestSms({ phone, purpose = 'LOGIN', simulateError = false }) {
  return apiFetch('/api/v1/auth/sms/request', {
    method: 'POST',
    body: { phone: toE164(phone), purpose, simulateError },
    skipAuthHandler: true,
  })
}

export async function verifySms({ phone, code }) {
  const res = await apiFetch('/api/v1/auth/sms/verify', {
    method: 'POST',
    body: { phone: toE164(phone), code: String(code).replace(/\D/g, '') },
    skipAuthHandler: true,
  })
  return handleAuthResult(res)
}

export async function resetPasswordConfirm({ phone, code, newPassword }) {
  const res = await apiFetch('/api/v1/auth/password/reset-confirm', {
    method: 'POST',
    body: { phone: toE164(phone), code: String(code).replace(/\D/g, ''), newPassword },
    skipAuthHandler: true,
  })
  return handleAuthResult(res)
}

export async function socialLogin(provider, { simulateError = false } = {}) {
  const res = await apiFetch(`/api/v1/auth/social/${provider}`, {
    method: 'POST',
    body: { simulateError },
    skipAuthHandler: true,
  })
  return handleAuthResult(res)
}

export async function logoutSession(all = false) {
  try {
    if (all) {
      await apiFetch('/api/v1/auth/logout-all', { method: 'POST', skipAuthHandler: true })
    } else {
      const refreshToken = getRefreshToken()
      if (refreshToken) {
        await apiFetch('/api/v1/auth/logout', {
          method: 'POST',
          body: { refreshToken },
          skipAuthHandler: true,
        })
      }
    }
  } catch {
  } finally {
    clearTokens()
  }
}

export async function fetchMe() {
  const u = await apiFetch('/api/v1/me', { skipAuthHandler: true })
  return mapUserDto(u)
}

export async function updateMe({ firstName, lastName, email, city }) {
  const u = await apiFetch('/api/v1/me', {
    method: 'PATCH',
    body: { firstName, lastName, email: email || undefined, city },
  })
  return mapUserDto(u)
}

export async function uploadAvatar(file) {
  const fd = new FormData()
  fd.append('file', file)
  const u = await apiFetch('/api/v1/me/avatar', { method: 'POST', body: fd, isFormData: true })
  return mapUserDto(u)
}

export async function deleteAvatar() {
  const u = await apiFetch('/api/v1/me/avatar', { method: 'DELETE' })
  return mapUserDto(u)
}

export function requestPhoneChange(phone, simulateError = false) {
  return apiFetch('/api/v1/me/phone/request-change', {
    method: 'POST',
    body: { phone: toE164(phone), simulateError },
  })
}

export async function confirmPhoneChange(phone, code) {
  const u = await apiFetch('/api/v1/me/phone/confirm-change', {
    method: 'POST',
    body: { phone: toE164(phone), code: String(code).replace(/\D/g, '') },
  })
  return mapUserDto(u)
}

export function changePassword(currentPassword, newPassword) {
  return apiFetch('/api/v1/me/password', {
    method: 'PATCH',
    body: { currentPassword, newPassword },
  })
}

export function fetchSessions() {
  return apiFetch('/api/v1/me/sessions')
}

export function revokeSession(sessionId) {
  return apiFetch(`/api/v1/me/sessions/${sessionId}`, { method: 'DELETE' })
}

export function revokeOtherSessions() {
  return apiFetch('/api/v1/me/sessions', { method: 'DELETE' })
}

export async function deleteMyAccount() {
  await apiFetch('/api/v1/me', { method: 'DELETE' })
  clearTokens()
}
