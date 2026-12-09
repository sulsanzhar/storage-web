import { useRef, useState } from 'react'
import { Check, Minus, Navigation, Plus } from 'lucide-react'
import { formatPrice } from '../app/spaceFit'
import { computeBboxFromPanZoom, projectLatLng } from './mappers'

const ME = { x: 46, y: 50 }
const PARKS = [
  { x: 23, y: 33, w: 16, h: 22 },
  { x: 8, y: 52, w: 8, h: 20 },
  { x: 83, y: 15, w: 14, h: 14 },
  { x: 72, y: 70, w: 20, h: 16 },
]

export default function SearchMap({ listings, selectedId, hoverId, onSelect, onOpen, onMoved }) {
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [searchOnMove, setSearchOnMove] = useState(true)
  const drag = useRef(null)
  const viewportRef = useRef(null)

  const coordsOf = (l) => (Array.isArray(l.map) ? l.map : projectLatLng(l.lat, l.lng))
  const selected = listings.find((l) => l.id === selectedId)

  const pins = []
  const ordered = [...listings].sort((a, b) => (b.id === selectedId) - (a.id === selectedId) || (b.id === hoverId) - (a.id === hoverId))
  for (const l of ordered) {
    const [x, y] = coordsOf(l)
    if (x < 3 || x > 97 || y < 4 || y > 96) continue
    if (pins.some((p) => {
      const [px, py] = coordsOf(p)
      return Math.abs(px - x) < 7 && Math.abs(py - y) < 5
    })) continue
    pins.push(l)
  }

  const emitMoved = (nextPan, nextZoom) => {
    if (!searchOnMove || !onMoved) return
    const rect = viewportRef.current?.getBoundingClientRect()
    const bbox = computeBboxFromPanZoom(nextPan, nextZoom, rect?.width || 600, rect?.height || 460)
    onMoved(bbox)
  }

  const onPointerDown = (e) => {
    if (e.target.closest('button, a, label')) return
    drag.current = { x: e.clientX, y: e.clientY, pan, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true
    setPan({ x: d.pan.x + dx, y: d.pan.y + dy })
  }
  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    if (d?.moved) emitMoved(pan, zoom)
  }

  const recenter = () => {
    const nextPan = { x: 0, y: 0 }
    setPan(nextPan)
    setZoom(1)
    if (onMoved) onMoved(null)
  }

  const changeZoom = (delta) => {
    const nextZoom = Math.max(0.8, Math.min(1.8, +(zoom + delta).toFixed(1)))
    setZoom(nextZoom)
    emitMoved(pan, nextZoom)
  }

  const selectedCoords = selected ? coordsOf(selected) : null

  return (
    <div className="smap">
      <div
        ref={viewportRef}
        className="smap__viewport"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="smap__layer" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
          <svg className="smap__base" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <rect width="100" height="100" fill="#e9eef6" />
            {PARKS.map((p, i) => <ellipse key={i} cx={p.x} cy={p.y} rx={p.w / 2} ry={p.h / 2} fill="#d6eadb" />)}
            <polygon points="62,0 66,0 41,100 37,100" fill="#cfe0f6" />
            {[10, 31, 53, 75, 91].map((x) => <rect key={x} x={x - 0.5} y="0" width="1" height="100" fill="#fff" />)}
            {[12, 33, 56, 78].map((y) => <rect key={y} x="0" y={y - 0.8} width="100" height="1.6" fill="#fff" />)}
            <path d="M8 58 L48 100" stroke="#fff" strokeWidth="1.6" />
          </svg>
          <div className="smap__me" style={{ left: `${ME.x}%`, top: `${ME.y}%` }} aria-label="Вы здесь"><span /></div>
          {pins.map((l) => {
            const [x, y] = coordsOf(l)
            const active = l.id === selectedId
            return (
              <button
                key={l.id}
                className={`smap__pin ${active ? 'is-active' : ''} ${hoverId === l.id ? 'is-hover' : ''}`}
                style={{ left: `${x}%`, top: `${y}%` }}
                onClick={() => onSelect(l.id)}
                aria-label={`${l.title}, ${formatPrice(l.price)} тенге`}
              >
                {formatPrice(l.price)} ₸
              </button>
            )
          })}
          {selected && selectedCoords && selectedCoords[0] >= 3 && selectedCoords[0] <= 97 && (
            <div className="smap__popup" style={{ left: `${selectedCoords[0]}%`, top: `${selectedCoords[1]}%` }}>
              {selected.img && <img src={selected.img} alt="" />}
              <div>
                <strong>{selected.title}</strong>
                <small>{formatPrice(selected.price)} ₸ / мес{selected.km !== null ? ` · ${selected.km} км` : ''}</small>
              </div>
              <button className="btn btn--primary btn--xs" onClick={() => onOpen(selected)}>Смотреть</button>
            </div>
          )}
        </div>
      </div>

      <label className="smap__toggle">
        <input type="checkbox" checked={searchOnMove} onChange={(e) => setSearchOnMove(e.target.checked)} />
        <span className="box">{searchOnMove && <Check size={12} strokeWidth={3} />}</span>
        Искать при перемещении карты
      </label>

      <div className="smap__controls">
        <div className="map__zoom">
          <button aria-label="Приблизить" onClick={() => changeZoom(0.2)}><Plus size={18} /></button>
          <button aria-label="Отдалить" onClick={() => changeZoom(-0.2)}><Minus size={18} /></button>
        </div>
        <button className="map__locate" aria-label="Вернуться к моему местоположению" onClick={recenter}><Navigation size={17} /></button>
      </div>

      <span className="smap__legend"><i /> Вы здесь</span>
    </div>
  )
}
