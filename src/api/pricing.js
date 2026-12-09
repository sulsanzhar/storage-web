import { apiFetch } from './client'

const FORM_TYPE_TO_CODE = {
  garage: 'GARAGE',
  box: 'BOX',
  pantry: 'PANTRY',
  container: 'CONTAINER',
  room: 'ROOM',
  basement: 'BASEMENT',
}

export function estimatePrice(form) {
  const type = FORM_TYPE_TO_CODE[form.type] || form.type
  const area = Number(String(form.area).replace(',', '.'))
  if (!type || !(area > 0)) return Promise.resolve(null)
  return apiFetch('/api/v1/price-estimates', {
    method: 'POST',
    body: {
      type,
      area,
      amenities: Array.isArray(form.amen) ? form.amen : [],
      district: form.district || undefined,
      lat: form.lat,
      lng: form.lng,
      verified: form.verified ?? true,
    },
  })
}
