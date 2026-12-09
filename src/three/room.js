 
 

import { itemDef } from './catalog'

export const KIND_BY_TYPE = {
  Гараж: 'garage', Бокс: 'box', Кладовая: 'pantry', Контейнер: 'container', Комната: 'room', Подвал: 'basement',
  garage: 'garage', box: 'box', pantry: 'pantry', container: 'container', room: 'room',
}

const STYLE = {
  garage: { wall: 'brick', wallColor: '#b9a493', floor: 'concrete', floorColor: '#9a9a96', door: 'swing-gate', light: 'cold', ratio: 2, height: 2.5 },
  box: { wall: 'metal', wallColor: '#c9d1dc', floor: 'concrete', floorColor: '#a3a6ab', door: 'roll-up', light: 'cold', ratio: 1.3, height: 2.4 },
  pantry: { wall: 'plaster', wallColor: '#e6e1d8', floor: 'tile', floorColor: '#b7b0a6', door: 'door', light: 'warm', ratio: 1.4, height: 2.4 },
  container: { wall: 'metal', wallColor: '#b4643c', floor: 'wood', floorColor: '#8a6a48', door: 'container-doors', light: 'cold', ratio: 0, height: 2.39 },
  room: { wall: 'plaster', wallColor: '#ece8e1', floor: 'laminate', floorColor: '#b08b62', door: 'door', light: 'warm', ratio: 1.2, height: 2.7 },
  basement: { wall: 'concrete', wallColor: '#b5b1aa', floor: 'concrete', floorColor: '#8f8d88', door: 'door', light: 'warm', ratio: 1.5, height: 2.3 },
}

const round = (v, s = 0.05) => +(Math.round(v / s) * s).toFixed(2)

export function roomDims(area, kind, ratio) {
  const a = Math.max(1, Number(area) || 6)
  if (kind === 'container' && !ratio) {
    const width = 2.35
    return { width, depth: round(Math.max(1.2, a / width)) }
  }
  const r = ratio || STYLE[kind]?.ratio || 1.3
  const width = round(Math.max(0.9, Math.sqrt(a / r)))
  return { width, depth: round(a / width) }
}

export function buildRoom({ kind = 'box', area, height, ratio, ...overrides }) {
  const style = STYLE[kind] || STYLE.box
  const { width, depth } = roomDims(area, kind, ratio)
  const h = Number(String(height || '').replace(',', '.')) || style.height
  return {
    kind,
    area: +(width * depth).toFixed(1),
    width,
    depth,
    height: Math.min(4.5, Math.max(1.6, h)),
    wall: style.wall,
    wallColor: style.wallColor,
    floor: style.floor,
    floorColor: style.floorColor,
    door: style.door,
    light: style.light,
    shelves: false,
    window: false,
    ...overrides,
  }
}

const HEIGHT_BY_TYPE = { Гараж: 2.5, Бокс: 2.4, Контейнер: 2.39, Подвал: 2.3 }

export function roomFromListing(l) {
  const kind = KIND_BY_TYPE[l.type] || 'box'
  return buildRoom({ kind, area: l.area, height: HEIGHT_BY_TYPE[l.type] || 2.7, shelves: kind === 'box' && l.area >= 6 })
}

export function roomFromForm(f) {
  return buildRoom({ kind: KIND_BY_TYPE[f.type] || 'box', area: f.area, height: f.height })
}

 

let uidSeq = 0
export const newUid = () => `i${Date.now().toString(36)}${(uidSeq++).toString(36)}`

export function size(inst) {
  const def = itemDef(inst.id)
  return inst.rot % 2 ? { w: def.d, d: def.w, h: def.h } : { w: def.w, d: def.d, h: def.h }
}

export function box(inst, at = inst) {
  const s = size(inst)
  return { minX: at.x - s.w / 2, maxX: at.x + s.w / 2, minZ: at.z - s.d / 2, maxZ: at.z + s.d / 2, h: s.h }
}

const EPS = 1e-3
const overlaps = (a, b) => a.minX < b.maxX - EPS && a.maxX > b.minX + EPS && a.minZ < b.maxZ - EPS && a.maxZ > b.minZ + EPS

 
export function resolveY(inst, at, items, room) {
  const b = box(inst, at)
  if (b.minX < -room.width / 2 - EPS || b.maxX > room.width / 2 + EPS || b.minZ < -room.depth / 2 - EPS || b.maxZ > room.depth / 2 + EPS) return null
  const def = itemDef(inst.id)
  let y = 0
  for (const o of items) {
    if (o.uid === inst.uid) continue
    const ob = box(o)
    if (!overlaps(b, ob)) continue
    if (!def.stack || !itemDef(o.id).stack) return null
    y = Math.max(y, (o.y || 0) + ob.h)
  }
   
  if (y > 0) {
    const below = items.filter((o) => o.uid !== inst.uid && overlaps(b, box(o)) && Math.abs((o.y || 0) + box(o).h - y) < EPS)
    const support = below.reduce((s, o) => {
      const ob = box(o)
      return s + Math.max(0, Math.min(b.maxX, ob.maxX) - Math.max(b.minX, ob.minX)) * Math.max(0, Math.min(b.maxZ, ob.maxZ) - Math.max(b.minZ, ob.minZ))
    }, 0)
    if (support < (b.maxX - b.minX) * (b.maxZ - b.minZ) * 0.5) return null
  }
  if (y + b.h > room.height + EPS) return null
   
  if (y > 0 && y + b.h > Math.min(room.height, 2.0) + EPS) return null
  return y
}

 
 
export function autoPlace(id, items, room) {
  const def = itemDef(id)
  const xs = new Set([-room.width / 2])
  const zs = new Set([-room.depth / 2])
  items.forEach((o) => {
    const b = box(o)
    xs.add(b.maxX); xs.add(b.minX); zs.add(b.maxZ); zs.add(b.minZ)
  })
  const candidates = []
  for (const rot of [0, 1]) {
    const inst = { uid: '_new', id, rot }
    const s = size(inst)
    for (const x0 of xs) for (const z0 of zs) {
      const at = { x: x0 + s.w / 2, z: z0 + s.d / 2 }
      const y = resolveY(inst, at, items, room)
      if (y === null) continue
      candidates.push({ rot, x: at.x, z: at.z, y })
    }
  }
  if (!candidates.length) return null
   
  candidates.sort((a, b) => {
    const ya = def.stack ? 0 : a.y
    const yb = def.stack ? 0 : b.y
    return ya - yb || a.z - b.z || a.x - b.x || a.y - b.y
  })
  const c = candidates[0]
  return { uid: newUid(), id, rot: c.rot, x: +c.x.toFixed(3), z: +c.z.toFixed(3), y: +c.y.toFixed(3) }
}

export function addMany(list, items, room) {
  let next = [...items]
  let failed = 0
  for (const { id, count } of list) {
    for (let i = 0; i < count; i++) {
      const placed = autoPlace(id, next, room)
      if (placed) next = [...next, placed]
      else failed++
    }
  }
  return { items: next, failed }
}

 
export function settle(items, room) {
  const sorted = [...items].sort((a, b) => (a.y || 0) - (b.y || 0))
  const placed = []
  for (const it of sorted) {
    const y = resolveY(it, it, placed, room)
    placed.push({ ...it, y: y ?? 0 })
  }
  return placed
}

export function stats(items, room) {
  const floor = room.width * room.depth
  const cap = floor * room.height
  let floorUsed = 0
  let volume = 0
  for (const it of items) {
    const s = size(it)
    volume += s.w * s.d * s.h
    if (!(it.y > EPS)) floorUsed += s.w * s.d
  }
  return {
    floorPct: Math.min(100, Math.round((floorUsed / floor) * 100)),
    volumePct: Math.min(100, Math.round((volume / cap) * 100)),
    volume: +volume.toFixed(1),
    capacity: +cap.toFixed(1),
    count: items.length,
  }
}
