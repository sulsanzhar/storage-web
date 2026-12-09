
const NUMBER_WORDS = {
  один: 1, одна: 1, одно: 1, два: 2, две: 2, пара: 2, три: 3, четыре: 4, пять: 5,
  шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10,
}

const ITEMS = [
  { re: /диван/, volume: 2.5 },
  { re: /шкаф/, volume: 2.4 },
  { re: /коробк|короб/, volume: 0.15 },
  { re: /стиральн/, volume: 0.6 },
  { re: /велосипед|велик/, volume: 1.2 },
  { re: /холодильник/, volume: 1 },
  { re: /кроват|матрас/, volume: 2 },
  { re: /комод/, volume: 0.8 },
  { re: /тумб/, volume: 0.4 },
  { re: /стол(?!ь)/, volume: 0.8 },
  { re: /стул/, volume: 0.3 },
  { re: /кресл/, volume: 0.9 },
  { re: /телевизор/, volume: 0.2 },
  { re: /чемодан/, volume: 0.15 },
  { re: /шин|колес|резин/, volume: 0.12, defaultCount: 4 },
  { re: /лыж|сноуборд/, volume: 0.2 },
  { re: /коляск/, volume: 0.4 },
  { re: /мотоцикл|скутер/, volume: 3 },
  { re: /мешк|сумк/, volume: 0.1 },
]

const CEILING = 2.2
const AISLE = 0.415

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function estimate(text) {
  const parts = text.split(/,|;|\sи\s|\n|\./).map((p) => p.trim()).filter(Boolean)
  const items = []
  for (const part of parts) {
    const lower = part.toLowerCase()
    const item = ITEMS.find((i) => i.re.test(lower))
    if (!item) continue
    const num = lower.match(/(\d+)/)
    const word = lower.split(/\s+/).find((w) => NUMBER_WORDS[w])
    const count = num ? Number(num[1]) : word ? NUMBER_WORDS[word] : item.defaultCount || 1
    items.push({ label: capitalize(part), volume: +(item.volume * count).toFixed(1) })
  }
  if (!items.length) return null

  const sum = items.reduce((s, i) => s + i.volume, 0)
  const aisle = +(sum * AISLE).toFixed(1)
  const volume = sum + aisle
  const area = volume / CEILING
  const low = Math.max(1, Math.floor(area))
  const high = low + 2
  const rows = [...items, { label: 'Запас на проходы', volume: aisle }]
  const max = Math.max(...rows.map((r) => r.volume))

  let kinds
  if (high <= 4) kinds = [`Кладовая ${low}–${high} м²`, 'Мини-бокс']
  else if (high <= 10) kinds = [`Бокс ${low}–${high} м²`, 'Малый гараж']
  else if (high <= 20) kinds = ['Гараж', 'Склад-бокс']
  else kinds = ['Большой гараж', 'Склад']

  const hasBulky = items.some((i) => /шкаф|кроват|диван/i.test(i.label))
  const tip = hasBulky
    ? `Разберите крупную мебель и уберите коробки вертикально — хватит ${low} м² и сэкономите ~8 000 ₸/мес`
    : `Ставьте коробки в штабель до потолка — хватит ${low} м² вместо ${high}`

  return {
    rows: rows.map((r) => ({ ...r, share: r.volume / (max * 1.15) })),
    volume: Math.round(volume),
    low,
    high,
    kinds,
    tip,
  }
}

export function formatPrice(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export function shortName(full) {
  const [first = '', last = ''] = full.trim().split(/\s+/)
  return last ? `${first} ${last[0]}.` : first
}

export function initials(full) {
  const [first = '', last = ''] = full.trim().split(/\s+/)
  return (first[0] || '') + (last[0] || '')
}
