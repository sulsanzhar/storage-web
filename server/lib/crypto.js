import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'

export async function hashPassword(password) {
  return bcrypt.hash(String(password), 10)
}

export async function verifyPassword(password, hash) {
  if (!hash) return false
  return bcrypt.compare(String(password), hash)
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url')
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex')
}

export function generateOtpCode() {
  return String(crypto.randomInt(1000, 10000))
}

export function hashOtp(code) {
  return crypto.createHash('sha256').update(String(code)).digest('hex')
}
