import { DISTRICTS, inAlmaty, screenAngle } from '../search/geo'
import { searchListings } from '../api/catalog'
import { askAssistantApi } from '../api/assistant'
import { districtLabelToCode, mapAssistantResponse } from '../search/mappers'
import place1 from '../assets/place-1.jpg'

export async function askAssistant({
  text,
  address,
  geo,
  district,
  radiusKm,
  photoMediaIds,
  clarification,
  skipClarification,
}) {
  const payload = {
    text,
    address: address?.trim() || undefined,
    geo: geo || undefined,
    district: district ? districtLabelToCode(district) : undefined,
    radiusKm: Number.isFinite(radiusKm) ? radiusKm : undefined,
    photoMediaIds: photoMediaIds?.length ? photoMediaIds : undefined,
    clarification: clarification?.trim() || undefined,
    skipClarification: skipClarification ? true : undefined,
  }
  const response = await askAssistantApi(payload)
  return mapAssistantResponse(response)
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

export async function fetchNearbyPreview(origin, { limit = 30, signal } = {}) {
  const res = await searchListings(
    { lat: origin.lat, lng: origin.lng, sort: 'distance', limit, page: 1 },
    { signal },
  )
  return (res.items || []).map((item) => ({
    id: item.id,
    listingId: item.id,
    img: item.coverUrl || place1,
    title: item.title,
    address: item.address,
    km: item.distanceKm ?? 0,
    price: item.price,
    area: item.area,
    lat: item.lat,
    lng: item.lng,
    angle: screenAngle(origin, { lat: item.lat, lng: item.lng }),
  }))
}
