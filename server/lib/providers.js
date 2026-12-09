import { config } from '../config.js'
import { ApiError } from './errors.js'

/**
 * Server-side test adapters for SMS, OAuth (Google/Apple/Telegram), and notification delivery.
 * Supports explicit success and error simulation; exposes `providerMode` to the UI as required by TZ.
 */
export function getProviderMeta() {
  return {
    mode: config.testProvidersMode,
    sandbox: config.testProvidersMode !== 'production',
  }
}

export async function sendSmsCode({ phone, code, purpose, simulateError = false }) {
  if (simulateError || phone.endsWith('0000')) {
    throw new ApiError(
      503,
      'SMS_PROVIDER_UNAVAILABLE',
      'Тестовый SMS-провайдер временно недоступен. Попробуйте ещё раз чуть позже.',
      { provider: 'sms', mode: config.testProvidersMode },
    )
  }

  return {
    delivered: true,
    provider: 'sms-sandbox',
    mode: config.testProvidersMode,
    purpose,
    demoCode: config.testProvidersMode !== 'production' ? code : undefined,
  }
}

const SOCIAL_DEMO_PROFILES = {
  google: {
    providerUserId: 'google-demo-1001',
    name: 'Данияр Сапаров',
    email: 'daniyar.s@gmail.com',
    phone: '+77012345678',
    username: null,
  },
  apple: {
    providerUserId: 'apple-demo-2001',
    name: 'Айгерим Нурланова',
    email: 'aigerim.n@icloud.com',
    phone: '+77071112233',
    username: null,
  },
  telegram: {
    providerUserId: 'tg-demo-3001',
    name: 'Данияр Сапаров',
    email: 'daniyar.s@mail.kz',
    phone: '+77012345678',
    username: '@daniyar_s',
  },
}

export async function authenticateSocialProvider(provider, payload = {}) {
  const { simulateError = false, account = null } = payload

  if (simulateError) {
    const names = { google: 'Google', apple: 'Apple ID', telegram: 'Telegram' }
    throw new ApiError(
      502,
      'SOCIAL_AUTH_FAILED',
      `Не удалось завершить вход через ${names[provider] || provider} (тестовая ошибка провайдера).`,
      { provider, mode: config.testProvidersMode },
    )
  }

  const preset = SOCIAL_DEMO_PROFILES[provider]
  if (!preset) {
    throw new ApiError(400, 'UNSUPPORTED_PROVIDER', `Провайдер ${provider} не поддерживается`)
  }

  return {
    provider,
    mode: config.testProvidersMode,
    providerUserId: account?.providerUserId || preset.providerUserId,
    name: account?.name || preset.name,
    email: account?.email || preset.email,
    phone: account?.phone || preset.phone,
    username: account?.username || preset.username,
  }
}

export async function dispatchExternalNotification({ channel, user, notification, simulateError = false }) {
  if (simulateError) {
    return {
      channel,
      status: 'failed',
      mode: config.testProvidersMode,
      error: `Тестовая ошибка доставки канала ${channel}`,
    }
  }
  return {
    channel,
    status: 'delivered',
    mode: config.testProvidersMode,
    recipient: channel === 'email' ? user.email : channel === 'sms' ? user.phone : user.id,
    title: notification.title,
  }
}
