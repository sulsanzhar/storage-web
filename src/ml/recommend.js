import { LISTINGS } from '../search/listings'
import { cosine, standardize } from './linalg'

const TYPES = ['Гараж', 'Бокс', 'Кладовая', 'Контейнер', 'Комната', 'Подвал']
const AMEN = ['heat', 'h24', 'video', 'lift', 'security', 'power']
const W = { type: 1.6, area: 1.2, ppm: 0.8, amen: 0.5, geo: 1.0 }

const raw = (l) => [
  Math.log(l.area), l.price / l.area, l.lat ?? 0, l.lng ?? 0,
]
const sc = standardize(LISTINGS.map(raw))

function vec(l) {
  const [area, ppm, lat, lng] = sc.apply(raw(l))
  return [
    ...TYPES.map((t) => (t === l.type ? W.type : 0)),
    area * W.area, ppm * W.ppm, lat * W.geo, lng * W.geo,
    ...AMEN.map((a) => (l.amen.includes(a) ? W.amen : 0)),
  ]
}

const VECTORS = new Map(LISTINGS.map((l) => [l.id, vec(l)]))

export function similar(listing, k = 4) {
  const v = VECTORS.get(listing.id) || vec(listing)
  return LISTINGS
    .filter((l) => l.id !== listing.id)
    .map((l) => ({ l, score: cosine(v, VECTORS.get(l.id)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
}

 
export function userProfile(likedIds) {
  const vs = likedIds.map((id) => VECTORS.get(id)).filter(Boolean)
  if (!vs.length) return null
  return vs[0].map((_, j) => vs.reduce((s, v) => s + v[j], 0) / vs.length)
}

export function scoreFor(profile, l) {
  return profile ? cosine(profile, VECTORS.get(l.id) || vec(l)) : 0
}

export const matchPct = (score) => Math.round(Math.max(0, Math.min(1, (score + 1) / 2)) * 100)
