import place1 from '../assets/place-1.jpg'
import place2 from '../assets/place-2.jpg'
import place3 from '../assets/place-3.jpg'
import place4 from '../assets/place-4.jpg'
import place5 from '../assets/place-5.jpg'
import place6 from '../assets/place-6.jpg'
import { addCoords } from './geo'

const TYPE_TAG = { Гараж: 'Гараж', Бокс: 'Мини-склад', Кладовая: 'Кладовая', Контейнер: 'Контейнер', Комната: 'Комната', Подвал: 'Подвал' }
const TYPE_ICON = { Гараж: 'garage', Бокс: 'box', Кладовая: 'basement', Контейнер: 'warehouse', Комната: 'room', Подвал: 'basement' }

const BASE = [
  { title: 'Гараж 18 м² у Достык Плаза', type: 'Гараж', area: 18, address: 'пр. Достык 132', km: 1.2, rating: 4.9, price: 45000, img: place2, amen: ['h24', 'video', 'security', 'heat'], extra: ['dry'], chips: ['h24', 'video', 'heat'], access: 'self', verified: true, instant: true, minTerm: 1, map: [30.9, 31.9] },
  { title: 'Бокс 7 м², тёплый склад', type: 'Бокс', area: 7, address: 'ул. Кабанбай батыра 76', km: 1.8, rating: 4.8, price: 32000, img: place1, amen: ['h24', 'security', 'heat'], chips: ['h24', 'security'], access: 'self', verified: true, instant: false, minTerm: 1, map: [38, 18] },
  { title: 'Гараж 12 м² во дворе', type: 'Гараж', area: 12, address: 'ул. Тимирязева 42', km: 2.4, rating: 4.7, price: 38000, img: place6, amen: ['video'], chips: ['call', 'video'], access: 'call', verified: true, instant: false, minTerm: 1, map: [23.8, 56.9] },
  { title: 'Бокс 5 м² у метро Абай', type: 'Бокс', area: 5, address: 'пр. Абая 52', km: 2.9, rating: 5.0, price: 22000, img: place3, amen: ['h24', 'security'], chips: ['h24', 'security'], access: 'self', verified: true, instant: true, minTerm: 1, map: [63.9, 61.9] },
  { title: 'Кладовая 6 м² в ЖК Нурлы Тау', type: 'Кладовая', area: 6, address: 'пр. Аль-Фараби 7', km: 3.1, rating: 4.6, price: 19000, img: place4, amen: ['video'], extra: ['dry'], chips: ['dry', 'video'], access: 'call', verified: true, instant: false, minTerm: 1, map: [73.8, 31.9] },
  { title: 'Контейнер 14 м² на охраняемой', type: 'Контейнер', area: 14, address: 'мкр. Алгабас, 5', km: 6.4, rating: 4.8, price: 38000, img: place5, amen: ['security'], extra: ['car'], chips: ['security', 'car'], access: 'self', verified: false, instant: true, minTerm: 3, map: [53.9, 84] },
  { title: 'Сухая комната 10 м²', type: 'Комната', area: 10, address: 'ул. Жандосова 58', km: 3.6, rating: 4.9, price: 35000, img: place1, amen: ['heat', 'h24'], chips: ['heat', 'h24'], access: 'call', verified: true, instant: false, minTerm: 1, map: [15.8, 82] },
  { title: 'Гараж 20 м² с ямой', type: 'Гараж', area: 20, address: 'ул. Розыбакиева 247', km: 4.0, rating: 4.7, price: 41000, img: place2, amen: ['power', 'video'], chips: ['power', 'video'], access: 'self', verified: true, instant: false, minTerm: 1, map: [85.9, 71.9] },
]

const STREETS = [
  'ул. Сатпаева', 'ул. Толе би', 'пр. Райымбека', 'ул. Жибек Жолы', 'ул. Наурызбай батыра', 'ул. Байзакова',
  'ул. Гагарина', 'пр. Назарбаева', 'ул. Шевченко', 'ул. Манаса', 'ул. Ауэзова', 'мкр. Самал-2', 'мкр. Коктем-1',
  'ул. Курмангазы', 'ул. Богенбай батыра', 'ул. Байтурсынова', 'ул. Желтоксан', 'мкр. Орбита-3', 'ул. Утеген батыра',
]
const NOTES = {
  Гараж: ['в кооперативе', 'с воротами-роллетами', 'рядом с домом', 'у парка', 'в паркинге ЖК', 'кирпичный'],
  Бокс: ['на складе', 'с климат-контролем', 'у метро', 'в бизнес-центре', 'с кодовым замком'],
  Кладовая: ['в ЖК', 'в подвале дома', 'на этаже', 'у лифта'],
  Контейнер: ['на охраняемой площадке', 'у трассы', 'на базе'],
  Комната: ['в частном доме', 'в офисе', 'на первом этаже'],
  Подвал: ['в частном доме', 'сухой', 'с отдельным входом'],
}
const IMAGES = [place1, place2, place3, place4, place5, place6]
const AMEN = ['heat', 'h24', 'video', 'lift', 'security', 'power']

function mulberry32(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function generate(count, rand, { types, minArea, maxArea, maxTerm }) {
  const pick = (arr) => arr[Math.floor(rand() * arr.length)]
  return Array.from({ length: count }, () => {
    const type = pick(types)
    const area = Math.round(minArea + rand() * (maxArea - minArea))
    const km = +(3 + rand() * 7).toFixed(1)
    const pro = rand() < 0.4
    const amen = pro ? ['heat', 'h24', 'security', ...['video', 'lift', 'power'].filter(() => rand() < 0.5)] : AMEN.filter(() => rand() < 0.3)
    const angle = rand() * Math.PI * 2
    return {
      title: `${type === 'Бокс' ? 'Бокс' : type} ${area} м² ${pick(NOTES[type])}`,
      type,
      area,
      address: `${pick(STREETS)} ${Math.floor(rand() * 250) + 1}`,
      km,
      rating: +(4.3 + rand() * 0.7).toFixed(1),
      price: Math.round((area * (1600 + rand() * 1800) + 6000) / 1000) * 1000,
      img: pick(IMAGES),
      amen,
      extra: rand() < 0.3 ? ['dry'] : rand() < 0.2 ? ['car'] : [],
      access: pro || rand() < 0.5 ? 'self' : 'call',
      verified: pro || rand() < 0.7,
      instant: rand() < 0.4,
      minTerm: rand() < 0.85 ? 1 : maxTerm,
      map: [46 + Math.cos(angle) * km * 6.5, 50 + Math.sin(angle) * km * 6.8],
    }
  })
}

function build() {
  const rand = mulberry32(20261014)
  const baseMatching = BASE.filter((b) => (b.type === 'Гараж' || b.type === 'Бокс') && b.area >= 5 && b.area <= 20 && b.minTerm <= 3).length
  const matching = generate(128 - baseMatching, rand, { types: ['Гараж', 'Бокс', 'Бокс'], minArea: 5, maxArea: 20, maxTerm: 3 })
  const others = [
    ...generate(26, rand, { types: ['Кладовая', 'Комната', 'Подвал', 'Контейнер'], minArea: 3, maxArea: 30, maxTerm: 6 }),
    ...generate(14, rand, { types: ['Гараж', 'Бокс'], minArea: 22, maxArea: 60, maxTerm: 6 }),
    ...generate(8, rand, { types: ['Бокс'], minArea: 1, maxArea: 4, maxTerm: 3 }),
    ...generate(6, rand, { types: ['Контейнер'], minArea: 20, maxArea: 45, maxTerm: 12 }),
  ]
  others.forEach((o) => { if (o.type === 'Контейнер' && o.area > 40) o.price = Math.max(o.price, 52000) })
  others.push(
    { title: 'Контейнер 45 м² на базе', type: 'Контейнер', area: 45, address: 'ул. Бекмаханова 93', km: 7.8, rating: 4.6, price: 48000, img: place5, amen: ['security', 'h24'], extra: ['car'], access: 'self', verified: true, instant: true, minTerm: 1, map: [12, 22] },
    { title: 'Контейнер 42 м² у трассы', type: 'Контейнер', area: 42, address: 'ул. Илийская 12', km: 9.1, rating: 4.5, price: 46000, img: place1, amen: ['security'], extra: ['car'], access: 'self', verified: true, instant: false, minTerm: 1, map: [90, 88] },
  )

  return addCoords([...BASE, ...matching, ...others]).map((l, i) => ({
    ...l,
    id: i + 1,
    city: 'Алматы',
    tag: TYPE_TAG[l.type],
    icon: TYPE_ICON[l.type],
    extra: l.extra || [],
  }))
}

export const LISTINGS = build()

export const TYPE_OPTIONS = ['Гараж', 'Бокс', 'Кладовая', 'Контейнер', 'Комната', 'Подвал']

export const AREA_OPTIONS = [
  { id: 'any', label: 'Любая', test: () => true },
  { id: 'lt5', label: 'до 5 м²', test: (a) => a < 5 },
  { id: '5-20', label: '5–20 м²', test: (a) => a >= 5 && a <= 20 },
  { id: '20-40', label: '20–40 м²', test: (a) => a > 20 && a <= 40 },
  { id: 'gt40', label: 'более 40 м²', test: (a) => a > 40 },
]

export const TERM_OPTIONS = [
  { id: 'any', label: 'Любой', months: Infinity },
  { id: '1', label: '1 месяц', months: 1 },
  { id: '3', label: '3 месяца', months: 3 },
  { id: '6', label: '6 месяцев', months: 6 },
  { id: '12', label: '1 год', months: 12 },
]

export const PRICE_OPTIONS = [
  { id: 'any', label: 'Любая', max: Infinity },
  { id: '10', label: 'до 10 000 ₸', max: 10000 },
  { id: '20', label: 'до 20 000 ₸', max: 20000 },
  { id: '30', label: 'до 30 000 ₸', max: 30000 },
  { id: '50', label: 'до 50 000 ₸', max: 50000 },
]

export const AMENITIES = [
  { id: 'heat', label: 'Отопление', chip: 'Отопление' },
  { id: 'h24', label: 'Доступ 24/7', chip: '24/7' },
  { id: 'video', label: 'Видеонаблюдение', chip: 'Видео' },
  { id: 'lift', label: 'Грузовой лифт', chip: 'Лифт' },
  { id: 'security', label: 'Охрана', chip: 'Охрана' },
  { id: 'power', label: 'Розетка 220V', chip: 'Розетка 220V' },
]

export const ACCESS_OPTIONS = [
  { id: 'any', label: 'Любой', hint: 'Показать все варианты' },
  { id: 'self', label: 'Самостоятельный доступ', hint: 'Код, ключ-бокс или электронный замок' },
  { id: 'call', label: 'По звонку владельцу', hint: 'Владелец встречает лично' },
]

export const LOCATIONS = [
  'Алматы, Медеуский район',
  'Алматы, Бостандыкский район',
  'Алматы, Алмалинский район',
  'Алматы, Ауэзовский район',
  'Астана, Есильский район',
  'Шымкент, Аль-Фарабийский район',
]

export const CITY_IN = { Алматы: 'Алматы', Астана: 'Астане', Шымкент: 'Шымкенте' }
