 
 

export const CATALOG = [
  { id: 'box', label: 'Коробка', w: 0.6, d: 0.4, h: 0.4, stack: true, color: '#c89b62', group: 'Коробки и сумки' },
  { id: 'box_big', label: 'Большая коробка', w: 0.8, d: 0.6, h: 0.6, stack: true, color: '#b98a52', group: 'Коробки и сумки' },
  { id: 'suitcase', label: 'Чемодан', w: 0.5, d: 0.3, h: 0.75, stack: true, color: '#2f4b7c', group: 'Коробки и сумки' },
  { id: 'bag', label: 'Мешок / сумка', w: 0.6, d: 0.4, h: 0.35, stack: true, color: '#5c6b7a', group: 'Коробки и сумки' },
  { id: 'sofa', label: 'Диван', w: 2.0, d: 0.9, h: 0.85, color: '#6b7fa8', group: 'Мебель' },
  { id: 'armchair', label: 'Кресло', w: 0.9, d: 0.85, h: 0.9, color: '#8a6f9e', group: 'Мебель' },
  { id: 'wardrobe', label: 'Шкаф', w: 1.2, d: 0.6, h: 2.0, color: '#a07850', group: 'Мебель' },
  { id: 'dresser', label: 'Комод', w: 1.0, d: 0.5, h: 0.85, color: '#b08860', group: 'Мебель' },
  { id: 'mattress', label: 'Матрас / кровать', w: 2.0, d: 1.6, h: 0.3, color: '#e9e4da', group: 'Мебель' },
  { id: 'table', label: 'Стол', w: 1.2, d: 0.8, h: 0.75, color: '#9c7a54', group: 'Мебель' },
  { id: 'chair', label: 'Стул', w: 0.45, d: 0.5, h: 0.9, color: '#7a5c3e', group: 'Мебель' },
  { id: 'shelf', label: 'Стеллаж', w: 1.0, d: 0.4, h: 1.8, color: '#8d96a3', group: 'Мебель' },
  { id: 'fridge', label: 'Холодильник', w: 0.6, d: 0.65, h: 1.8, color: '#eef1f5', group: 'Техника' },
  { id: 'washer', label: 'Стиральная машина', w: 0.6, d: 0.6, h: 0.85, color: '#f4f6f8', group: 'Техника' },
  { id: 'tv', label: 'Телевизор в коробке', w: 1.2, d: 0.15, h: 0.75, color: '#d8c3a0', group: 'Техника' },
  { id: 'tires', label: 'Шины, 4 шт', w: 0.65, d: 0.65, h: 0.9, color: '#22252b', group: 'Авто и спорт' },
  { id: 'bike', label: 'Велосипед', w: 1.75, d: 0.6, h: 1.05, color: '#d94a3a', group: 'Авто и спорт' },
  { id: 'moto', label: 'Мотоцикл', w: 2.0, d: 0.8, h: 1.15, color: '#1f2937', group: 'Авто и спорт' },
  { id: 'skis', label: 'Лыжи / сноуборд', w: 0.3, d: 0.2, h: 1.7, color: '#1b5cf2', group: 'Авто и спорт' },
  { id: 'stroller', label: 'Коляска', w: 0.6, d: 0.9, h: 1.0, color: '#3d4a5c', group: 'Авто и спорт' },
]

export const CATALOG_GROUPS = [...new Set(CATALOG.map((c) => c.group))]
export const itemDef = (id) => CATALOG.find((c) => c.id === id)

const NUMBER_WORDS = {
  один: 1, одна: 1, одно: 1, два: 2, две: 2, пара: 2, три: 3, четыре: 4, пять: 5,
  шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, бір: 1, екі: 2, үш: 3, төрт: 4, бес: 5, он: 10,
}

const PATTERNS = [
  { re: /больш\S* короб/, id: 'box_big' },
  { re: /коробк|короб|қорап/, id: 'box' },
  { re: /чемодан/, id: 'suitcase' },
  { re: /мешк|мешок|сумк/, id: 'bag' },
  { re: /диван/, id: 'sofa' },
  { re: /кресл/, id: 'armchair' },
  { re: /шкаф/, id: 'wardrobe' },
  { re: /комод|тумб/, id: 'dresser' },
  { re: /кроват|матрас/, id: 'mattress' },
  { re: /стол(?!ь)/, id: 'table' },
  { re: /стул/, id: 'chair' },
  { re: /стеллаж|полк/, id: 'shelf' },
  { re: /холодильник|тоңазытқыш/, id: 'fridge' },
  { re: /стиральн|кір жуғыш/, id: 'washer' },
  { re: /телевизор|теледидар/, id: 'tv' },
  { re: /шин|колес|резин|дөңгелек/, id: 'tires', per: 4 },
  { re: /мотоцикл|скутер/, id: 'moto' },
  { re: /велосипед|велик/, id: 'bike' },
  { re: /лыж|сноуборд/, id: 'skis' },
  { re: /коляск/, id: 'stroller' },
]

 
export function parseItems(text) {
  if (!text) return []
  const parts = text.toLowerCase().split(/,|;|\sи\s|\n|\.|\+/).map((p) => p.trim()).filter(Boolean)
  const out = []
  for (const part of parts) {
    const p = PATTERNS.find((x) => x.re.test(part))
    if (!p) continue
    const num = part.match(/(\d+)/)
    const word = part.split(/\s+/).find((w) => NUMBER_WORDS[w])
    let count = num ? Number(num[1]) : word ? NUMBER_WORDS[word] : 1
    if (p.per) count = Math.max(1, Math.round(count / p.per))
    out.push({ id: p.id, count: Math.min(count, 60) })
  }
  return out
}
