import place1 from '../assets/place-1.jpg'
import place2 from '../assets/place-2.jpg'
import place3 from '../assets/place-3.jpg'
import place4 from '../assets/place-4.jpg'
import place5 from '../assets/place-5.jpg'
import place6 from '../assets/place-6.jpg'
import { LISTINGS } from '../search/listings'
import { formatPrice } from '../app/spaceFit'

const IMAGES = [place1, place2, place3, place4, place5, place6]

export function parseDate(iso) {
  if (!iso || typeof iso !== 'string') return new Date(NaN)
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toIso(date) {
  const p = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

export function fmtDate(iso) {
  if (!iso || typeof iso !== 'string') return '—'
  const parts = iso.slice(0, 10).split('-')
  if (parts.length !== 3) return iso
  const [y, m, d] = parts
  return `${d}.${m}.${y}`
}

export function addMonths(iso, months) {
  const d = parseDate(iso)
  d.setMonth(d.getMonth() + months)
  return toIso(d)
}

export function daysBetween(fromIso, toIsoStr) {
  return Math.round((parseDate(toIsoStr) - parseDate(fromIso)) / 86400000)
}

export function todayIso() {
  return toIso(new Date())
}

export function tomorrowIso() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return toIso(d)
}

export function plural(n, [one, few, many]) {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

export const monthsLabel = (n) => `${n} ${plural(n, ['месяц', 'месяца', 'месяцев'])}`
export const daysLabel = (n) => `${n} ${plural(n, ['день', 'дня', 'дней'])}`

export const TERMS = [
  { months: 1, discount: 0 },
  { months: 3, discount: 0.05 },
  { months: 6, discount: 0.1 },
]

export function quote(price, months) {
  const rate = TERMS.find((t) => t.months === months)?.discount || 0
  const base = price * months
  const discount = Math.round(base * rate)
  return { base, rate, discount, fee: 0, total: base - discount }
}

const OWNERS = [
  { name: 'Ерлан Ахметов', rating: 4.9, reviews: 32, response: '~15 мин', months: 9 },
  { name: 'Тимур Жумабаев', rating: 4.8, reviews: 21, response: '~30 мин', months: 14 },
  { name: 'Айгерим Касымова', rating: 5.0, reviews: 12, response: '~10 мин', months: 5 },
  { name: 'Нурлан Беков', rating: 4.7, reviews: 18, response: '~1 ч', months: 22 },
  { name: 'Мадина Сейткали', rating: 4.9, reviews: 27, response: '~20 мин', months: 11 },
  { name: 'Руслан Омаров', rating: 4.6, reviews: 9, response: '~40 мин', months: 3 },
]

const DISTRICTS = ['Медеуский', 'Бостандыкский', 'Алмалинский', 'Ауэзовский', 'Алатауский', 'Жетысуский', 'Наурызбайский', 'Турксибский']
const BASE_DISTRICT = { 1: 'Медеуский', 2: 'Медеуский', 3: 'Бостандыкский', 4: 'Алмалинский', 5: 'Бостандыкский', 6: 'Алатауский', 7: 'Ауэзовский', 8: 'Бостандыкский' }
const BASE_REVIEWS = { 1: 32, 2: 21, 3: 15, 4: 18, 5: 9, 6: 11, 7: 6, 8: 14 }

const AMEN_TAGS = { h24: 'Доступ 24/7', video: 'Видеонаблюдение', security: 'Охрана', heat: 'Отопление', power: 'Розетка 220V', lift: 'Грузовой лифт', dry: 'Сухое помещение', car: 'Подъезд для авто' }

export const shortName = (full) => {
  if (!full || typeof full !== 'string') return 'Владелец'
  const parts = full.trim().split(/\s+/)
  return parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0]
}
export const initialsOf = (full) => {
  if (!full || typeof full !== 'string') return 'ВЛ'
  return full.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('')
}

export function getListing(id) {
  return LISTINGS.find((l) => l.id === Number(id))
}

export function details(l) {
  if (!l) {
    return {
      id: '',
      title: 'Помещение для хранения',
      fullTitle: 'Помещение для хранения',
      shortTitle: 'Помещение',
      address: 'Алматы',
      district: '',
      fullAddress: 'Алматы',
      img: place1,
      photos: [place1],
      tags: [],
      specs: [],
      description: '',
      reviews: 0,
      owner: { name: 'Владелец', short: 'Владелец', initials: 'ВЛ', rating: 5, reviews: 0, response: '~15 мин', months: 1 },
    }
  }
  const owner = l.id === 1 ? OWNERS[0] : l.id === 4 ? OWNERS[1] : OWNERS[l.id % OWNERS.length]
  const isGarage = l.type === 'Гараж'
  const district = BASE_DISTRICT[l.id] || DISTRICTS[l.id % DISTRICTS.length]
  const amenTags = [...l.amen, ...l.extra].map((a) => AMEN_TAGS[a])
  const start = IMAGES.indexOf(l.img)
  const photos = Array.from({ length: 8 }, (_, i) => IMAGES[(start + i) % IMAGES.length])
  const shortTitle = l.id === 1 ? 'Гараж 18 м² на Достык' : l.title
  const description = l.id === 1
    ? 'Сухой отапливаемый гараж в охраняемом кооперативе, въезд с пр. Достык. Подходит для хранения мебели, шин, сезонных вещей и мотоцикла. Круглосуточный доступ по коду, видеонаблюдение по периметру, рядом остановка и ТРЦ.'
    : `${l.type} ${l.area} м² в районе ${district}. Подходит для хранения ${l.area >= 10 ? 'мебели, бытовой техники и коробок после переезда' : 'коробок, сезонных вещей, шин и велосипеда'}. ${l.amen.includes('h24') ? 'Доступ круглосуточно. ' : 'Доступ по договорённости с владельцем. '}${l.amen.includes('video') ? 'Ведётся видеонаблюдение. ' : ''}${l.amen.includes('heat') ? 'Зимой помещение отапливается.' : 'Помещение сухое, без протечек.'}`

  return {
    ...l,
    fullTitle: l.id === 1 ? 'Тёплый гараж 18 м² у ТРЦ Достык Плаза' : l.title,
    shortTitle,
    district,
    fullAddress: `Алматы, ${district} · ${l.address}`,
    reviews: BASE_REVIEWS[l.id] || 3 + (l.id % 25),
    tags: [l.tag, ...amenTags],
    photos,
    description,
    specs: [
      { icon: 'area', label: 'Площадь', value: `${l.area} м²` },
      { icon: 'height', label: 'Высота потолка', value: isGarage ? '2.5 м' : l.type === 'Бокс' ? '2.4 м' : '2.7 м' },
      { icon: 'gate', label: isGarage ? 'Ворота' : 'Вход', value: isGarage ? '2.4 × 2.1 м' : l.type === 'Бокс' || l.type === 'Контейнер' ? 'рольставня 1.8 м' : 'дверь 0.9 м' },
      { icon: 'power', label: 'Электричество', value: l.amen.includes('power') || isGarage ? '220 В, свет' : 'Свет' },
    ],
    owner: { ...owner, short: shortName(owner.name), initials: initialsOf(owner.name) },
  }
}

export const INITIAL_RENTALS = [
  { id: 'B-10482', listingId: 1, start: '2026-08-15', end: '2026-11-15', paid: 45000, method: 'Kaspi Gold •• 4417', receipt: '00231', code: '4417', rating: 0 },
  { id: 'B-09917', listingId: 4, start: '2026-07-01', end: '2026-10-01', paid: 66000, method: 'Visa •• 6789', receipt: '00187', code: '2093', rating: 0 },
]

export function rentalStatus(r) {
  const today = todayIso()
  if (r.end <= today) return 'done'
  if (r.start > today) return 'upcoming'
  return 'active'
}

export function downloadReceipt(r, l) {
  const d = details(l)
  const text = [
    'STORAGE SPACES — ЭЛЕКТРОННАЯ КВИТАНЦИЯ',
    `Квитанция №${r.receipt}`,
    '',
    `Бронь: ${r.id}`,
    `Объект: ${d.fullTitle}`,
    `Адрес: Алматы, ${l.address}`,
    `Владелец: ${d.owner.name}`,
    `Период: ${fmtDate(r.start)} – ${fmtDate(r.end)}`,
    `Оплачено: ${formatPrice(r.paid)} ₸`,
    `Способ оплаты: ${r.method}`,
    '',
    'Спасибо, что пользуетесь Storage Spaces!',
  ].join('\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `kvitanciya-${r.receipt}.txt`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const MY_LISTINGS = [
  { id: 'm1', status: 'published', title: 'Тёплый гараж 18 м² у Достык Плаза', meta: 'Гараж · 18 м² · 45 000 ₸ / мес · пр. Достык 132', img: place2, views: 312, favs: 24, listingId: 1,
    requests: [
      { id: 'q1', name: 'Алишер Б.', text: 'с 10.10 на 3 мес', note: 'ответьте за 24 ч' },
      { id: 'q2', name: 'Дина К.', text: 'с 20.10 на 1 мес', note: 'ответьте за 36 ч' },
    ] },
  { id: 'm2', status: 'moderation', title: 'Бокс 6 м² на Абая', meta: 'Мини-склад · 6 м² · 32 000 ₸ / мес · ул. Абая 150', img: place6, sentAgo: '12 мин назад', progress: 0.33 },
  { id: 'm3', status: 'draft', title: 'Контейнер 14 м², мкр. Алгабас', meta: 'Последнее изменение: сегодня, 13:05 · фото не добавлены', img: null, step: 2, steps: 4, next: 'Фотографии' },
  { id: 'm4', status: 'rejected', title: 'Свободная комната под хранение', meta: 'Комната · 12 м² · 15 000 ₸ / мес · ул. Толе би 286', img: place4,
    reasons: ['Некачественные фотографии', 'Неточный адрес'],
    comment: '«Фото слишком тёмные — на 2 из 3 снимков не видно помещение. Уточните номер дома: по адресу Толе би 286 несколько строений.»',
    moderator: 'Модератор Рамзат А. · 08.10.2026, 16:40' },
  { id: 'm5', status: 'rented', title: 'Кладовая 8 м² на Сейфуллина', meta: 'Кладовая · 8 м² · 28 000 ₸ / мес · ул. Сейфуллина 498', img: place6, tenant: 'Мария К.', until: '2026-12-20' },
]

export const LISTING_STATUSES = [
  { id: 'all', label: 'Все' },
  { id: 'published', label: 'Опубликованы' },
  { id: 'moderation', label: 'На модерации' },
  { id: 'draft', label: 'Черновики' },
  { id: 'rejected', label: 'Отклонены' },
  { id: 'rented', label: 'Сданы' },
]
