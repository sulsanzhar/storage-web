import place1 from '../assets/place-1.jpg'
import { DISTRICTS, screenAngle } from './geo'
import { AREA_OPTIONS, PRICE_OPTIONS, TERM_OPTIONS } from './listings'
import { cityOf } from './filters'

export const RU_TYPE_TO_CODE = {
  Гараж: 'GARAGE',
  Бокс: 'BOX',
  Кладовая: 'PANTRY',
  Контейнер: 'CONTAINER',
  Комната: 'ROOM',
  Подвал: 'BASEMENT',
}

export const CODE_TO_RU_TYPE = {
  GARAGE: 'Гараж',
  BOX: 'Бокс',
  PANTRY: 'Кладовая',
  CONTAINER: 'Контейнер',
  ROOM: 'Комната',
  BASEMENT: 'Подвал',
}

export const CODE_TO_TAG = {
  GARAGE: 'Гараж',
  BOX: 'Мини-склад',
  PANTRY: 'Кладовая',
  CONTAINER: 'Контейнер',
  ROOM: 'Комната',
  BASEMENT: 'Подвал',
}

export const CODE_TO_ICON = {
  GARAGE: 'garage',
  BOX: 'box',
  PANTRY: 'basement',
  CONTAINER: 'warehouse',
  ROOM: 'room',
  BASEMENT: 'basement',
}

export const DISTRICT_CODE_TO_LABEL = {
  medeu: 'Медеуский',
  bostandyk: 'Бостандыкский',
  almaly: 'Алмалинский',
  auezov: 'Ауэзовский',
  zhetysu: 'Жетысуский',
  turksib: 'Турксибский',
  alatau: 'Алатауский',
  nauryzbay: 'Наурызбайский',
}

const DISTRICT_LABEL_TO_CODE = {
  'Алматы, Медеуский район': 'medeu',
  'Алматы, Бостандыкский район': 'bostandyk',
  'Алматы, Алмалинский район': 'almaly',
  'Алматы, Ауэзовский район': 'auezov',
  'Алматы, Жетысуский район': 'zhetysu',
  'Алматы, Турксибский район': 'turksib',
  'Алматы, Алатауский район': 'alatau',
  'Алматы, Наурызбайский район': 'nauryzbay',
}

const AMEN_TAG_LABELS = {
  h24: 'Доступ 24/7',
  video: 'Видеонаблюдение',
  security: 'Охрана',
  heat: 'Отопление',
  power: 'Розетка 220V',
  lift: 'Грузовой лифт',
  dry: 'Сухое помещение',
  car: 'Подъезд для авто',
}

const SHORT_AMEN_TAGS = {
  h24: '24/7',
  security: 'Охрана',
  video: 'Видео',
  heat: 'Отопление',
  dry: 'Сухо',
}

// Almaty bounding box for projecting WGS-84 coordinates into the 0..100 SVG map viewport
export const MAP_BOUNDS = {
  south: 43.17,
  north: 43.35,
  west: 76.78,
  east: 77.01,
}

export function projectLatLng(lat, lng) {
  const x = ((lng - MAP_BOUNDS.west) / (MAP_BOUNDS.east - MAP_BOUNDS.west)) * 100
  const y = ((MAP_BOUNDS.north - lat) / (MAP_BOUNDS.north - MAP_BOUNDS.south)) * 100
  return [
    Math.max(4, Math.min(96, +x.toFixed(2))),
    Math.max(5, Math.min(95, +y.toFixed(2))),
  ]
}

export function unprojectXY(x, y) {
  const lng = MAP_BOUNDS.west + (x / 100) * (MAP_BOUNDS.east - MAP_BOUNDS.west)
  const lat = MAP_BOUNDS.north - (y / 100) * (MAP_BOUNDS.north - MAP_BOUNDS.south)
  return { lat: +lat.toFixed(5), lng: +lng.toFixed(5) }
}

export function computeBboxFromPanZoom(pan, zoom, viewportWidth = 600, viewportHeight = 460) {
  const latSpan = (MAP_BOUNDS.north - MAP_BOUNDS.south) / zoom
  const lngSpan = (MAP_BOUNDS.east - MAP_BOUNDS.west) / zoom
  const centerLat = (MAP_BOUNDS.north + MAP_BOUNDS.south) / 2 + (pan.y / Math.max(1, viewportHeight)) * latSpan
  const centerLng = (MAP_BOUNDS.east + MAP_BOUNDS.west) / 2 - (pan.x / Math.max(1, viewportWidth)) * lngSpan

  const south = +(centerLat - latSpan / 2).toFixed(5)
  const north = +(centerLat + latSpan / 2).toFixed(5)
  const west = +(centerLng - lngSpan / 2).toFixed(5)
  const east = +(centerLng + lngSpan / 2).toFixed(5)
  return `${south},${west},${north},${east}`
}

export function formatFairEstimate(priceEstimate) {
  if (!priceEstimate) return null
  const { predicted, ratio, verdict, sampleSize, mae } = priceEstimate
  const label =
    verdict === 'good'
      ? `Выгодно · −${Math.round((1 - ratio) * 100)}%`
      : verdict === 'high'
        ? 'Выше рынка'
        : 'Рыночная цена'
  return { predicted, ratio, verdict, label, sampleSize, mae }
}

export function mapCardDtoToListing(dto) {
  const amen = Array.isArray(dto.amenities) ? dto.amenities : []
  const extra = amen.filter((a) => a === 'dry' || a === 'car')
  const coreAmen = amen.filter((a) => a !== 'dry' && a !== 'car')
  return {
    id: dto.id,
    title: dto.title,
    type: CODE_TO_RU_TYPE[dto.type] || dto.type,
    typeCode: dto.type,
    tag: CODE_TO_TAG[dto.type] || dto.type,
    icon: CODE_TO_ICON[dto.type] || 'box',
    area: dto.area,
    city: dto.city === 'Almaty' ? 'Алматы' : dto.city,
    district: dto.district,
    address: dto.address,
    lat: dto.lat,
    lng: dto.lng,
    km: dto.distanceKm ?? 0,
    price: dto.price,
    minTerm: dto.minTermMonths ?? 1,
    amen: coreAmen,
    extra,
    access: dto.access === 'CALL' ? 'call' : 'self',
    verified: Boolean(dto.verified),
    instant: Boolean(dto.instant),
    img: dto.coverUrl || place1,
    rating: dto.rating ?? 0,
    reviewsCount: dto.reviewsCount ?? 0,
    fair: formatFairEstimate(dto.priceEstimate),
    isFavorite: dto.isFavorite,
    map: projectLatLng(dto.lat, dto.lng),
  }
}

export function mapDetailDtoToView(dto) {
  const base = mapCardDtoToListing(dto)
  const photos = Array.isArray(dto.photoUrls) && dto.photoUrls.length > 0 ? dto.photoUrls : [base.img]
  const districtRu = DISTRICT_CODE_TO_LABEL[dto.district] || dto.district
  const fullAddress = `${base.city}, ${districtRu} район, ${dto.address}`
  const amenTags = (dto.amenities || []).map((k) => AMEN_TAG_LABELS[k]).filter(Boolean)
  const tags = [base.tag, ...amenTags]

  const specs = [
    { icon: 'area', label: 'Площадь', value: `${dto.area} м²` },
    { icon: 'height', label: 'Потолок', value: `${dto.ceilingHeight || 2.6} м` },
    { icon: 'gate', label: 'Доступ', value: dto.access === 'SELF' ? 'Самостоятельный' : 'По звонку' },
    { icon: 'power', label: 'Мин. срок', value: `от ${dto.minTermMonths || 1} мес` },
  ]

  const memberMonths = dto.owner?.memberSince
    ? Math.max(1, Math.round((Date.now() - new Date(dto.owner.memberSince).getTime()) / (30 * 86400_000)))
    : 1
  const ownerName = dto.owner
    ? `${dto.owner.firstName}${dto.owner.lastNameInitial ? ` ${dto.owner.lastNameInitial}.` : ''}`
    : 'Владелец'
  const initials = dto.owner
    ? `${dto.owner.firstName?.[0] || ''}${dto.owner.lastNameInitial || ''}`.toUpperCase()
    : 'ВЛ'

  return {
    ...base,
    fullTitle: dto.title,
    shortTitle: dto.title,
    fullAddress,
    description: dto.description || `${dto.title}. ${fullAddress}.`,
    photos,
    tags,
    specs,
    reviews: dto.stats?.reviewsCount ?? 0,
    rating: dto.stats?.rating ?? 0,
    isDemoStats: Boolean(dto.stats?.isDemo),
    viewsCount: dto.stats?.viewsCount ?? 0,
    availableFrom: dto.availableFrom || null,
    room3d: dto.room3d || null,
    owner: {
      id: dto.owner?.id,
      name: ownerName,
      short: ownerName,
      initials,
      rating: dto.owner?.rating ?? 5.0,
      reviews: dto.owner?.reviewsCount ?? 0,
      months: memberMonths,
      phoneVerified: Boolean(dto.owner?.phoneVerified),
      response: '~15 мин',
    },
  }
}

export function filtersToApiParams(filters, { sort = 'distance', page = 1, limit = 12, bbox } = {}) {
  const city = cityOf(filters.loc)
  const districtObj = DISTRICTS.find((d) => d.label === filters.loc)
  const areaOpt = AREA_OPTIONS.find((o) => o.id === filters.area)
  const termOpt = TERM_OPTIONS.find((o) => o.id === filters.term)
  const priceOpt = PRICE_OPTIONS.find((o) => o.id === filters.price)

  let areaMin
  let areaMax
  if (areaOpt?.id === 'lt5') areaMax = 4.99
  else if (areaOpt?.id === '5-20') { areaMin = 5; areaMax = 20 }
  else if (areaOpt?.id === '20-40') { areaMin = 20.01; areaMax = 40 }
  else if (areaOpt?.id === 'gt40') areaMin = 40.01

  return {
    city: city === 'Алматы' ? 'Almaty' : city,
    lat: districtObj?.lat,
    lng: districtObj?.lng,
    types: filters.types?.length ? filters.types.map((t) => RU_TYPE_TO_CODE[t] || t) : undefined,
    areaMin,
    areaMax,
    priceMax: priceOpt && Number.isFinite(priceOpt.max) ? priceOpt.max : undefined,
    termMonths: termOpt && Number.isFinite(termOpt.months) ? termOpt.months : undefined,
    amenities: filters.amen?.length ? filters.amen : undefined,
    access: filters.access && filters.access !== 'any' ? filters.access.toUpperCase() : undefined,
    verified: filters.verified ? true : undefined,
    instant: filters.instant ? true : undefined,
    need: filters.q?.trim() || undefined,
    bbox: bbox || undefined,
    sort,
    page,
    limit,
  }
}

export function mapSuggestionDto(s) {
  const map = {
    RELAX_PRICE_50K: { label: `Цена до 50 000 ₸ (${s.count})`, icon: 'wallet', patch: { price: '50' } },
    RELAX_AREA_20_40: { label: `Площадь 20–40 м² (${s.count})`, icon: 'scan', patch: { area: '20-40' } },
    RELAX_AREA_ANY: { label: `Любая площадь (${s.count})`, icon: 'scan', patch: { area: 'any' } },
    RELAX_TYPES_ANY: { label: `Любой тип помещения (${s.count})`, icon: 'grid', patch: { types: [] } },
    RELAX_TERM_ANY: { label: `Любой срок (${s.count})`, icon: 'calendar', patch: { term: 'any' } },
    RELAX_ADVANCED: {
      label: `Без доп. условий (${s.count})`,
      icon: 'sliders',
      patch: { amen: [], access: 'any', verified: false, instant: false },
    },
  }
  return map[s.code] || { label: `Ослабить фильтры (${s.count})`, icon: 'sliders', patch: {} }
}

export function districtLabelToCode(label) {
  return DISTRICT_LABEL_TO_CODE[label] || 'medeu'
}

const NOTE_MESSAGES = {
  AI_NO_PROVIDER: 'Ключ ИИ на сервере не задан — использован локальный расчёт по ключевым словам.',
  AI_UNAVAILABLE: 'ИИ-провайдеры временно недоступны — использован локальный расчёт.',
  AI_TIMEOUT: 'ИИ отвечал слишком долго — использован локальный расчёт.',
  GEOCODE_NOT_FOUND: 'Не удалось найти указанный адрес на карте — ищем от центра района.',
  RADIUS_WIDENED: 'В выбранном радиусе подходящих мест не нашлось — радиус поиска автоматически расширен.',
  PHOTOS_NOT_ANALYZED: 'Фотографии вещей не удалось распознать — учтён текстовый запрос.',
  GEO_OUTSIDE_ALMATY: 'Вы сейчас не в Алматы — ищем от центра выбранного района.',
}

export function mapAssistantResponse(res) {
  const originLabel = res.origin.fromGeo
    ? 'Рядом со мной'
    : res.origin.label || `Алматы, ${DISTRICT_CODE_TO_LABEL[res.origin.districtCode] || 'Медеуский'} район`

  const origin = {
    lat: res.origin.lat,
    lng: res.origin.lng,
    label: originLabel,
    mine: Boolean(res.origin.fromGeo),
  }

  const fit = res.fit
    ? {
        ...res.fit,
        rows: res.fit.rows.map((r) => ({
          ...r,
          label: r.isAisle ? 'Запас на проходы' : r.label,
        })),
        kinds: (res.fit.recommendedTypes || []).map((t) => CODE_TO_RU_TYPE[t] || t),
        tip: res.ai?.tip || null,
      }
    : null

  const found = (res.found || []).map((item) => ({
    id: item.id,
    listingId: item.id,
    img: item.coverUrl || place1,
    title: item.title,
    type: CODE_TO_TAG[item.type] || item.type,
    address: item.address,
    km: item.distanceKm ?? 0,
    match: item.match ?? 80,
    price: item.price,
    area: item.area,
    tags: (item.amenities || []).map((a) => SHORT_AMEN_TAGS[a]).filter(Boolean).slice(0, 3),
    lat: item.lat,
    lng: item.lng,
    angle: screenAngle(origin, { lat: item.lat, lng: item.lng }),
  }))

  const radiusKm = res.radius || 5
  const radius = {
    id: radiusKm,
    km: radiusKm,
    scale: Math.max(radiusKm, 5),
    label: `${radiusKm} км`,
  }

  return {
    source: res.source,
    model: res.model,
    ai: res.ai,
    summary: res.ai?.summary || null,
    fit,
    origin,
    radius,
    found,
    notes: (res.notes || []).map((code) => NOTE_MESSAGES[code] || code),
    needsClarification: Boolean(res.needsClarification),
    clarificationQuestion: res.clarificationQuestion || null,
    clarificationItems: Array.isArray(res.clarificationItems) ? res.clarificationItems : [],
  }
}
