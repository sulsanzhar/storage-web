 
 
 
 
 

import { analyzeAll, summarize, toJpegBase64 } from './photoAnalysis'
import { buildRoom, KIND_BY_TYPE, newUid } from '../three/room'

const TYPE_LABEL = { garage: 'гараж', pantry: 'кладовая или подвал', room: 'комната', box: 'мини-склад / бокс', container: 'контейнер' }

 
function lift(hex, target = 165) {
  if (!hex) return hex
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const l = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]
  const k = l < target ? target / Math.max(l, 20) : 1
  return `#${rgb.map((v) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0')).join('')}`
}

async function askVision(form, photos, signal) {
  const images = []
  for (const p of photos.slice(0, 4)) {
    try { images.push(await toJpegBase64(p.url)) } catch {   }
  }
  if (!images.length) throw new Error('нет фото для ИИ')
  const res = await fetch('/api/room3d', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ images, type: TYPE_LABEL[form.type] || 'помещение', area: Number(String(form.area).replace(',', '.')) || 0, height: Number(String(form.height).replace(',', '.')) || 0 }),
    signal,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json.ai) throw new Error(json.error || json.aiError || `сервер ответил ${res.status}`)
  return json
}

export const STAGES = ['Анализируем фото', 'ИИ распознаёт помещение', 'Строим 3D-модель']

export async function generateRoom(form, { onStage, signal } = {}) {
  const photos = form.photos.filter((p) => p.status === 'done' && p.url)
  const kind = KIND_BY_TYPE[form.type] || 'box'

  onStage?.(0)
  const analysis = await analyzeAll(photos.map((p) => p.url))
  const cv = summarize(analysis)

  onStage?.(1)
  let ai = null
  let aiError = null
  let model = null
  try {
    const r = await askVision(form, photos, signal)
    ai = r.ai
    model = r.model
  } catch (e) {
    if (signal?.aborted) throw e
    aiError = e.message
  }

  onStage?.(2)
  const overrides = {}
  if (cv.wallColor) overrides.wallColor = lift(cv.wallColor)
  if (cv.floorColor) overrides.floorColor = lift(cv.floorColor, 140)
  if (cv.metal && (kind === 'box' || kind === 'garage' || kind === 'container')) overrides.wall = 'metal'
  if (cv.rollUp && kind !== 'container') overrides.door = 'roll-up'
  if (analysis.length) overrides.light = cv.warm ? 'warm' : 'cold'

  if (ai) {
    Object.assign(overrides, {
      wall: ai.wall_material,
      floor: ai.floor_material,
      door: ai.door,
      light: ai.light,
      window: ai.window,
      shelves: ai.shelves,
    })
    if (/^#[0-9a-f]{6}$/i.test(ai.wall_color)) overrides.wallColor = lift(ai.wall_color)
    if (/^#[0-9a-f]{6}$/i.test(ai.floor_color)) overrides.floorColor = lift(ai.floor_color, 140)
  }

  const room = buildRoom({
    kind,
    area: form.area,
    height: form.height || (ai?.ceiling_height_m > 1.6 ? ai.ceiling_height_m : undefined),
    ratio: ai?.aspect > 1 && ai.aspect < 6 ? ai.aspect : undefined,
    ...overrides,
  })

   
  const fixtures = []
  if (room.shelves && room.width >= 1.2) {
    const n = Math.min(3, Math.floor((room.width - 0.2) / 1.0))
    for (let i = 0; i < n; i++) fixtures.push({ uid: newUid(), id: 'shelf', rot: 0, x: -room.width / 2 + 0.5 + i * 1.0, z: -room.depth / 2 + 0.2, y: 0 })
  }

  return {
    room,
    fixtures,
    source: ai ? 'ai' : 'cv',
    model,
    aiError,
    summary: ai?.summary || null,
    seen: ai?.objects || [],
    photos: analysis.map((a) => ({ url: a.url, issues: a.issues, score: a.score })),
    photoKey: photos.map((p) => p.id).join('|'),
    createdAt: Date.now(),
  }
}

export const photoKeyOf = (form) => form.photos.filter((p) => p.status === 'done' && p.url).map((p) => p.id).join('|')
