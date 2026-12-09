import { LISTINGS } from '../search/listings'
import { ridge } from './linalg'

const TYPES = ['Гараж', 'Бокс', 'Кладовая', 'Контейнер', 'Комната', 'Подвал']
const AMEN = ['heat', 'h24', 'video', 'lift', 'security', 'power', 'dry', 'car']

export function features({ type, area, amen = [], km = 4, verified = true }) {
  const a = Math.max(1, Number(area) || 1)
  return [
    a, Math.sqrt(a), Math.log(a),
    ...TYPES.map((t) => (t === type ? 1 : 0)),
    ...AMEN.map((x) => (amen.includes(x) ? 1 : 0)),
    Number(km) || 4,
    verified ? 1 : 0,
  ]
}

const fromListing = (l) => features({ type: l.type, area: l.area, amen: [...l.amen, ...(l.extra || [])], km: l.km, verified: l.verified })

function train(data, lambda = 2) {
  return ridge(data.map(fromListing), data.map((l) => l.price), lambda)
}

function crossValidate(data, k = 5) {
  const errs = []
  for (let f = 0; f < k; f++) {
    const test = data.filter((_, i) => i % k === f)
    const model = train(data.filter((_, i) => i % k !== f))
    test.forEach((l) => errs.push(Math.abs(model(fromListing(l)) - l.price)))
  }
  return errs.reduce((s, e) => s + e, 0) / errs.length
}

const model = train(LISTINGS)
const mae = crossValidate(LISTINGS)
const mean = LISTINGS.reduce((s, l) => s + l.price, 0) / LISTINGS.length
const ssTot = LISTINGS.reduce((s, l) => s + (l.price - mean) ** 2, 0)
const ssRes = LISTINGS.reduce((s, l) => s + (l.price - model(fromListing(l))) ** 2, 0)

export const MODEL_INFO = { n: LISTINGS.length, mae: Math.round(mae / 100) * 100, r2: +(1 - ssRes / ssTot).toFixed(2) }

const round = (v, step = 500) => Math.max(step, Math.round(v / step) * step)

const cache = new Map()
export function fairPrice(l) {
  if (cache.has(l.id)) return cache.get(l.id)
  const predicted = round(model(fromListing(l)))
  const ratio = l.price / predicted
  const verdict = ratio <= 0.8 ? 'good' : ratio >= 1.25 ? 'high' : 'market'
  const label = verdict === 'good' ? `Выгодно · −${Math.round((1 - ratio) * 100)}%` : verdict === 'high' ? 'Выше рынка' : 'Рыночная цена'
  const res = { predicted, ratio, verdict, label }
  cache.set(l.id, res)
  return res
}

const FORM_TYPE = { garage: 'Гараж', pantry: 'Кладовая', room: 'Комната', box: 'Бокс', container: 'Контейнер' }
const FORM_AMEN = { h24: 'h24', video: 'video', heat: 'heat', dry: 'dry' }

export function suggestPrice(form) {
  const area = Number(String(form.area).replace(',', '.'))
  if (!form.type || !(area > 0)) return null
  const amen = form.amen.map((a) => FORM_AMEN[a]).filter(Boolean)
  const price = round(model(features({ type: FORM_TYPE[form.type], area, amen, km: 4, verified: true })), 1000)
  return { price, low: round(price - mae, 1000), high: round(price + mae, 1000) }
}
