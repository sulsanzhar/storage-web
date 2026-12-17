
export const ALMATY_CENTER = { lat: 43.2389, lng: 76.9286 }

export const CITY_CENTERS = {
  Алматы: { lat: 43.2389, lng: 76.9286 },
  Астана: { lat: 51.1282, lng: 71.4304 },
  Шымкент: { lat: 42.3155, lng: 69.5869 },
  Караганда: { lat: 49.8047, lng: 73.1094 },
  Актобе: { lat: 50.2839, lng: 57.167 },
  Атырау: { lat: 47.0945, lng: 51.9238 },
  Павлодар: { lat: 52.2873, lng: 76.9674 },
  'Усть-Каменогорск': { lat: 49.9483, lng: 82.6279 },
}

export const DISTRICTS = [
  { label: 'Алматы, Медеуский район', lat: 43.2425, lng: 76.9690 },
  { label: 'Алматы, Бостандыкский район', lat: 43.2180, lng: 76.9050 },
  { label: 'Алматы, Алмалинский район', lat: 43.2480, lng: 76.9150 },
  { label: 'Алматы, Ауэзовский район', lat: 43.2250, lng: 76.8500 },
  { label: 'Алматы, Жетысуский район', lat: 43.2830, lng: 76.9370 },
  { label: 'Алматы, Турксибский район', lat: 43.3270, lng: 76.9600 },
  { label: 'Алматы, Алатауский район', lat: 43.2900, lng: 76.8450 },
  { label: 'Алматы, Наурызбайский район', lat: 43.1900, lng: 76.8000 },
]

const ADDRESS_COORDS = {
  'пр. Достык 132': [43.23607, 76.95886],
  'ул. Кабанбай батыра 76': [43.25019, 76.95531],
  'ул. Тимирязева 42': [43.22537, 76.91049],
  'пр. Абая 52': [43.23976, 76.9133],
  'пр. Аль-Фараби 7': [43.22752, 76.9378],
  'мкр. Алгабас, 5': [43.3080, 76.8360],
  'ул. Жандосова 58': [43.2304, 76.89698],
  'ул. Розыбакиева 247': [43.20136, 76.89292],
  'ул. Бекмаханова 93': [43.34364, 76.97334],
  'ул. Илийская 12': [43.2674, 76.9497],
}
const STREET_COORDS = {
  'ул. Сатпаева': [43.23393, 76.88189],
  'ул. Толе би': [43.24503, 76.85239],
  'пр. Райымбека': [43.27044, 76.94371],
  'ул. Жибек Жолы': [43.2605, 76.9405],
  'ул. Наурызбай батыра': [43.23498, 76.93899],
  'ул. Байзакова': [43.24674, 76.91234],
  'ул. Гагарина': [43.21441, 76.83232],
  'пр. Назарбаева': [43.22489, 76.95296],
  'ул. Шевченко': [43.24539, 76.93211],
  'ул. Манаса': [43.24453, 76.90797],
  'ул. Ауэзова': [43.25233, 76.90229],
  'мкр. Самал-2': [43.20644, 76.95186],
  'мкр. Коктем-1': [43.23231, 76.91833],
  'ул. Курмангазы': [43.24453, 76.94544],
  'ул. Богенбай батыра': [43.25346, 76.95008],
  'ул. Байтурсынова': [43.2410, 76.9285],
  'ул. Желтоксан': [43.24596, 76.94084],
  'мкр. Орбита-3': [43.19687, 76.87214],
  'ул. Утеген батыра': [43.22736, 76.87445],
}

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function addCoords(listings) {
  const rand = seeded(43238)
  return listings.map((l) => {
    const exact = ADDRESS_COORDS[l.address]
    if (exact) return { ...l, lat: exact[0], lng: exact[1] }
    const street = Object.keys(STREET_COORDS).find((s) => l.address.startsWith(s))
    const [lat, lng] = street ? STREET_COORDS[street] : [ALMATY_CENTER.lat, ALMATY_CENTER.lng]
    return { ...l, lat: +(lat + (rand() - 0.5) * 0.016).toFixed(5), lng: +(lng + (rand() - 0.5) * 0.022).toFixed(5) }
  })
}

const toRad = (d) => (d * Math.PI) / 180

export function distanceKm(a, b) {
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

export function screenAngle(from, to) {
  const east = (to.lng - from.lng) * Math.cos(toRad(from.lat))
  const north = to.lat - from.lat
  return (Math.atan2(-north, east) * 180) / Math.PI
}

export function inAlmaty(p) {
  return distanceKm(p, ALMATY_CENTER) < 30
}
