import { AREA_OPTIONS, CITY_IN, PRICE_OPTIONS, TERM_OPTIONS } from './listings'
import { estimate } from '../app/spaceFit'

export const DEFAULT_FILTERS = {
  loc: 'Алматы, Медеуский район',
  q: '',
  types: ['Гараж', 'Бокс'],
  area: '5-20',
  term: '3',
  price: 'any',
  amen: [],
  access: 'any',
  verified: false,
  instant: false,
}

export const EMPTY_FILTERS = { ...DEFAULT_FILTERS, q: '', types: [], area: 'any', term: 'any', price: 'any' }

export function cityOf(loc) {
  return loc.split(',')[0].trim()
}

export function cityIn(loc) {
  const city = cityOf(loc)
  return CITY_IN[city] || city
}

export function needFromQuery(q) {
  return q.trim() ? estimate(q) : null
}

export function applyFilters(list, f) {
  const area = AREA_OPTIONS.find((o) => o.id === f.area)
  const term = TERM_OPTIONS.find((o) => o.id === f.term)
  const price = PRICE_OPTIONS.find((o) => o.id === f.price)
  const need = needFromQuery(f.q)
  const city = cityOf(f.loc)
  return list.filter((l) =>
    l.city === city &&
    (!f.types.length || f.types.includes(l.type)) &&
    area.test(l.area) &&
    l.minTerm <= term.months &&
    l.price <= price.max &&
    f.amen.every((a) => l.amen.includes(a)) &&
    (f.access === 'any' || l.access === f.access) &&
    (!f.verified || l.verified) &&
    (!f.instant || l.instant) &&
    (!need || l.area >= need.low),
  )
}

export function sortListings(list, near) {
  return [...list].sort(near ? (a, b) => a.km - b.km : (a, b) => b.rating - a.rating || a.km - b.km)
}

export function countQuick(f) {
  return (f.types.length ? 1 : 0) + (f.area !== 'any' ? 1 : 0) + (f.term !== 'any' ? 1 : 0) + (f.price !== 'any' ? 1 : 0)
}

export function countAdvanced(f) {
  return f.amen.length + (f.access !== 'any' ? 1 : 0) + (f.verified ? 1 : 0) + (f.instant ? 1 : 0)
}

const TYPE_GEN = { Гараж: 'гаражей', Бокс: 'боксов', Кладовая: 'кладовых', Контейнер: 'контейнеров', Комната: 'комнат', Подвал: 'подвалов' }
const AREA_PHRASE = { lt5: 'меньше 5 м²', '5-20': 'площадью 5–20 м²', '20-40': 'площадью 20–40 м²', gt40: 'больше 40 м²' }

export function emptyReason(f) {
  if (cityOf(f.loc) !== 'Алматы') {
    return `В городе ${cityOf(f.loc)} мы только запускаемся — объявления появятся совсем скоро. Пока можно искать в Алматы.`
  }
  const parts = []
  parts.push(f.types.length ? f.types.map((t) => TYPE_GEN[t]).join(' и ') : 'мест')
  if (f.area !== 'any') parts.push(AREA_PHRASE[f.area])
  if (f.price !== 'any') parts.push(`дешевле ${PRICE_OPTIONS.find((p) => p.id === f.price).label.replace('до ', '')}`)
  const extra = countAdvanced(f) ? ' с выбранными удобствами' : ''
  return `Слишком много ограничений: ${parts.join(' ')}${extra} сейчас нет. Сбросьте фильтры или ослабьте один из них.`
}

export function relaxations(list, f) {
  const options = [
    f.price !== 'any' && f.price !== '50' && { label: 'Цена до 50 000 ₸', icon: 'wallet', patch: { price: '50' } },
    f.area === 'gt40' && { label: 'Площадь 20–40 м²', icon: 'scan', patch: { area: '20-40' } },
    f.area !== 'any' && f.area !== 'gt40' && { label: 'Любая площадь', icon: 'scan', patch: { area: 'any' } },
    f.types.length > 0 && { label: 'Любой тип помещения', icon: 'grid', patch: { types: [] } },
    f.term !== 'any' && { label: 'Любой срок', icon: 'calendar', patch: { term: 'any' } },
    countAdvanced(f) > 0 && { label: 'Без доп. условий', icon: 'sliders', patch: { amen: [], access: 'any', verified: false, instant: false } },
  ].filter(Boolean)
  const useful = options.filter((o) => applyFilters(list, { ...f, ...o.patch }).length > 0)
  return useful.slice(0, 3)
}

export function filtersFromParams(params) {
  if (![...params.keys()].length) return DEFAULT_FILTERS
  const list = (k) => (params.get(k) ? params.get(k).split(',').filter(Boolean) : [])
  return {
    loc: params.get('loc') || DEFAULT_FILTERS.loc,
    q: params.get('q') || '',
    types: list('type'),
    area: params.get('area') || 'any',
    term: params.get('term') || 'any',
    price: params.get('price') || 'any',
    amen: list('amen'),
    access: params.get('access') || 'any',
    verified: params.get('verified') === '1',
    instant: params.get('instant') === '1',
  }
}

export function filtersToParams(f, view, near) {
  const p = {}
  if (f.loc !== DEFAULT_FILTERS.loc) p.loc = f.loc
  if (f.q) p.q = f.q
  if (f.types.length) p.type = f.types.join(',')
  if (f.area !== 'any') p.area = f.area
  if (f.term !== 'any') p.term = f.term
  if (f.price !== 'any') p.price = f.price
  if (f.amen.length) p.amen = f.amen.join(',')
  if (f.access !== 'any') p.access = f.access
  if (f.verified) p.verified = '1'
  if (f.instant) p.instant = '1'
  if (view === 'map') p.view = 'map'
  if (!near) p.near = '0'
  if (!Object.keys(p).length) p.all = '1'
  return p
}

export function placesWord(n) {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return 'место'
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'места'
  return 'мест'
}
