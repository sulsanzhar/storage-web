import { LISTINGS } from '../search/listings'
import { DISTRICTS, distanceKm, inAlmaty, screenAngle } from '../search/geo'
import { estimate } from './spaceFit'

const CEILING = 2.2
const AISLE = 0.415

const TEXT = {
  ru: { aisle: 'Запас на проходы', pantry: 'Кладовая', miniBox: 'Мини-бокс', box: 'Бокс', smallGarage: 'Малый гараж', garage: 'Гараж', storeBox: 'Склад-бокс', bigGarage: 'Большой гараж', store: 'Склад' },
  kk: { aisle: 'Өтетін жерге қор', pantry: 'Сақтау бөлмесі', miniBox: 'Шағын бокс', box: 'Бокс', smallGarage: 'Шағын гараж', garage: 'Гараж', storeBox: 'Қойма-бокс', bigGarage: 'Үлкен гараж', store: 'Қойма' },
  en: { aisle: 'Aisle space', pantry: 'Storage room', miniBox: 'Mini box', box: 'Box', smallGarage: 'Small garage', garage: 'Garage', storeBox: 'Storage box', bigGarage: 'Large garage', store: 'Warehouse' },
}

const TAGS = [
  { test: (l) => l.amen.includes('h24'), tag: '24/7' },
  { test: (l) => l.amen.includes('security'), tag: 'Охрана' },
  { test: (l) => l.amen.includes('video'), tag: 'Видео' },
  { test: (l) => l.amen.includes('heat'), tag: 'Отопление' },
  { test: (l) => l.extra.includes('dry'), tag: 'Сухо' },
]

export async function askAssistant({ text, address }) {
  const res = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, address }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || `Сервер ответил ${res.status}`)
  return json
}

function fitFromAi(ai) {
  const t = TEXT[ai.language] || TEXT.ru
  const items = ai.items.filter((i) => i.volume_m3 > 0).map((i) => ({ label: i.name, volume: +i.volume_m3.toFixed(1) }))
  if (!items.length && !ai.min_area) return null
  const sum = items.reduce((s, i) => s + i.volume, 0)
  const aisle = +(sum * AISLE).toFixed(1)
  const volume = sum + aisle
  const low = ai.min_area ? Math.round(ai.min_area) : Math.max(1, Math.floor(volume / CEILING))
  const high = low + 2
  const rows = items.length ? [...items, { label: t.aisle, volume: aisle }] : []
  const max = Math.max(1, ...rows.map((r) => r.volume))

  let kinds
  if (high <= 4) kinds = [`${t.pantry} ${low}–${high} м²`, t.miniBox]
  else if (high <= 10) kinds = [`${t.box} ${low}–${high} м²`, t.smallGarage]
  else if (high <= 20) kinds = [t.garage, t.storeBox]
  else kinds = [t.bigGarage, t.store]

  return { rows: rows.map((r) => ({ ...r, share: r.volume / (max * 1.15) })), volume: Math.round(volume), low, high, kinds, tip: ai.tip }
}

export function resolveOrigin({ geo, place, district }) {
  const fallback = DISTRICTS.find((d) => d.label === district) || DISTRICTS[0]
  if (geo) {
    if (inAlmaty(geo)) return { lat: geo.lat, lng: geo.lng, label: 'Рядом со мной', mine: true }
    return { ...fallback, note: 'Вы сейчас не в Алматы — ищем от центра района.' }
  }
  if (place) return { lat: place.lat, lng: place.lng, label: place.label }
  return { ...fallback }
}

export function nearby(origin, limit = 30) {
  return LISTINGS
    .map((l) => ({ l, km: distanceKm(origin, l) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, limit)
    .map(({ l, km }) => toPlace(l, km, origin, 0))
}

function toPlace(l, km, origin, match) {
  return {
    id: l.id,
    listingId: l.id,
    img: l.img,
    title: l.title,
    type: l.tag,
    address: l.address,
    km: +km.toFixed(1),
    match,
    price: l.price,
    area: l.area,
    tags: TAGS.filter((t) => t.test(l)).map((t) => t.tag).slice(0, 3),
    angle: screenAngle(origin, l),
  }
}

export function pickPlaces({ fit, ai, origin, radiusKm }) {
  const target = fit ? (fit.low + fit.high) / 2 : null
  const types = ai?.types || []
  const amenities = ai?.amenities || []
  const maxPrice = ai?.max_price || Infinity

  return LISTINGS
    .map((l) => ({ l, km: distanceKm(origin, l) }))
    .filter(({ l, km }) => {
      if (km > radiusKm) return false
      if (fit && (l.area < fit.low || l.area > Math.max(fit.high * 3, fit.high + 10))) return false
      if (types.length && !types.includes(l.type)) return false
      if (l.price > maxPrice) return false
      return amenities.every((a) => l.amen.includes(a))
    })
    .map(({ l, km }) => {
      const areaPenalty = target ? Math.min(25, (Math.abs(l.area - target) / target) * 20) : 0
      const distPenalty = Math.min(12, (km / Math.max(1, Math.min(radiusKm, 15))) * 12)
      const match = Math.round(Math.max(60, Math.min(99, 100 - areaPenalty - distPenalty + (l.rating - 4.5) * 8)))
      return toPlace(l, km, origin, match)
    })
}

export function buildResult({ response, text }) {
  const ai = response.ai
  if (ai) {
    const fit = fitFromAi(ai)
    return { ai, fit, summary: ai.summary, source: 'ai' }
  }
  const fit = estimate(text)
  return { ai: null, fit, summary: null, source: 'local', reason: response.aiError }
}
