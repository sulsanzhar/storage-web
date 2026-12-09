import { apiFetch } from './client'

export function askAssistantApi(payload, { signal } = {}) {
  return apiFetch('/api/v1/assistant', {
    method: 'POST',
    body: payload,
    signal,
  })
}
