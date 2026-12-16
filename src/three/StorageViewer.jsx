import { useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Eye, Grid3x3, Move3d, Plus, RotateCw, Sparkles, Trash2, Wand2 } from 'lucide-react'
import { useToast } from '../components/useToast'
import StorageScene from './scene'
import { CATALOG, CATALOG_GROUPS, itemDef, parseItems } from './catalog'
import { addMany, autoPlace, resolveY, settle, size, stats } from './room'

const VIEWS = [
  { id: 'orbit', label: 'Обзор' },
  { id: 'inside', label: 'Изнутри' },
  { id: 'top', label: 'Сверху' },
]

const fmt = (n) => String(+n.toFixed(2)).replace('.', ',')

function verdict(s) {
  if (!s.count) return { tone: 'muted', text: 'Добавьте вещи из каталога или опишите их словами — расставим автоматически.' }
  if (s.floorPct < 60 && s.volumePct < 45) return { tone: 'green', text: 'Места с запасом — останется проход и место для новых вещей.' }
  if (s.floorPct < 85) return { tone: 'amber', text: 'Помещается впритык. Ставьте коробки штабелем, чтобы сохранить проход.' }
  return { tone: 'red', text: 'Тесно: проход почти не остаётся. Посмотрите помещение побольше.' }
}

export default function StorageViewer({ room, initialItems = [], initialText = '', editable = true, compact = false, onChange }) {
  const toast = useToast()
  const hostRef = useRef(null)
  const sceneRef = useRef(null)
  const [initialPlacement] = useState(() => addMany(parseItems(initialText), settle(initialItems, room), room))
  const [items, setItems] = useState(initialPlacement.items)
  const [unplaced, setUnplaced] = useState(initialPlacement.failed)
  const [selected, setSelected] = useState(null)
  const [view, setView] = useState(compact ? 'orbit' : 'orbit')
  const [grid, setGrid] = useState(true)
  const [text, setText] = useState(initialText)
  const itemsRef = useRef(items)
  useEffect(() => { itemsRef.current = items }, [items])

  useEffect(() => {
    const scene = new StorageScene(hostRef.current, {
      editable,
      autoRotate: compact,
      onSelect: (uid) => setSelected(uid),
      onMove: (uid, at) => setItems((list) => settle(list.map((i) => (i.uid === uid ? { ...i, ...at } : i)), room)),
    })
    sceneRef.current = scene
    scene.setRoom(room)
    scene.setItems(itemsRef.current, null)
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [room, editable, compact])

  useEffect(() => {
    sceneRef.current?.setItems(items, selected)
    onChange?.(items)
  }, [items, selected, onChange])

  useEffect(() => { sceneRef.current?.setView(view) }, [view])
  useEffect(() => { sceneRef.current?.setGrid(grid) }, [grid])

  const s = useMemo(() => stats(items, room), [items, room])
  const v = unplaced > 0
    ? { tone: 'red', text: `Не удалось разместить: ${unplaced}. Для всех вещей из описания не хватает места. Выберите помещение побольше или измените список.` }
    : verdict(s)
  const sel = items.find((i) => i.uid === selected)

  const add = (id) => {
    const placed = autoPlace(id, items, room)
    if (!placed) {
      toast(`«${itemDef(id).label}» уже не помещается`)
      return
    }
    setItems([...items, placed])
    setSelected(placed.uid)
  }

  const arrange = (e) => {
    e?.preventDefault()
    const list = parseItems(text)
    if (!list.length) {
      toast('Не нашли знакомых вещей. Пример: «диван, 10 коробок, 4 шины»')
      return
    }
    const res = addMany(list, items, room)
    setItems(res.items)
    setUnplaced(res.failed)
    setSelected(null)
    const added = res.items.length - items.length
    toast(res.failed ? `Расставили ${added}, не поместилось ещё ${res.failed}` : `Расставили ${added} ${added === 1 ? 'вещь' : 'вещей'}`)
  }

  const rotate = () => {
    if (!sel) return
    const turned = { ...sel, rot: ((sel.rot || 0) + 1) % 4 }
    const sz = size(turned)
    const at = {
      x: Math.min(room.width / 2 - sz.w / 2, Math.max(-room.width / 2 + sz.w / 2, sel.x)),
      z: Math.min(room.depth / 2 - sz.d / 2, Math.max(-room.depth / 2 + sz.d / 2, sel.z)),
    }
    const y = resolveY(turned, at, items, room)
    if (y === null) {
      toast('Для поворота не хватает места — сначала отодвиньте вещь')
      return
    }
    setItems(settle(items.map((i) => (i.uid === sel.uid ? { ...turned, ...at, y } : i)), room))
  }

  const remove = () => {
    if (!sel) return
    setItems(settle(items.filter((i) => i.uid !== sel.uid), room))
    setSelected(null)
  }

  const duplicate = () => sel && add(sel.id)

  useEffect(() => {
    if (!editable) return
    const onKey = (e) => {
      if (/input|textarea|select/i.test(e.target.tagName)) return
      if (!selected) return
      if (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') { e.preventDefault(); rotate() }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const counts = useMemo(() => {
    const m = new Map()
    items.forEach((i) => m.set(i.id, (m.get(i.id) || 0) + 1))
    return [...m.entries()]
  }, [items])

  const canvas = (
    <div className="v3d__stage">
      <div ref={hostRef} className="v3d__canvas" />
      <div className="v3d__views" role="tablist" aria-label="Вид">
        {VIEWS.map((x) => (
          <button key={x.id} role="tab" aria-selected={view === x.id} className={view === x.id ? 'is-active' : ''} onClick={() => setView(x.id)}>
            {x.id === 'inside' ? <Eye size={14} /> : x.id === 'top' ? <Grid3x3 size={14} /> : <Move3d size={14} />} {x.label}
          </button>
        ))}
      </div>
      <span className="v3d__dims">{fmt(room.width)} × {fmt(room.depth)} × {fmt(room.height)} м · {fmt(room.area)} м²</span>
      {!compact && (
        <label className="v3d__grid">
          <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> Сетка 1 м
        </label>
      )}
      {editable && !sel && <p className="v3d__hint">Перетаскивайте вещи мышью · вращайте сцену с зажатой кнопкой · колесо — масштаб</p>}
      {editable && sel && (
        <div className="v3d__toolbar">
          <b>{itemDef(sel.id).label}</b>
          <button onClick={rotate} title="Повернуть (R)"><RotateCw size={16} /> Повернуть</button>
          <button onClick={duplicate} title="Добавить ещё"><Copy size={16} /> Ещё</button>
          <button onClick={remove} className="is-danger" title="Удалить (Del)"><Trash2 size={16} /> Удалить</button>
        </div>
      )}
    </div>
  )

  if (compact) return <div className="v3d v3d--compact">{canvas}</div>

  return (
    <div className="v3d">
      {canvas}
      <aside className="v3d__side">
        <section className="v3d__stats">
          <div className="v3d__meter">
            <span>Пол занят <b>{s.floorPct}%</b></span>
            <span className="bar"><i style={{ width: `${s.floorPct}%` }} className={s.floorPct > 85 ? 'is-red' : s.floorPct > 60 ? 'is-amber' : ''} /></span>
          </div>
          <div className="v3d__meter">
            <span>Объём <b>{s.volumePct}%</b> <em>{fmt(s.volume)} из {fmt(s.capacity)} м³</em></span>
            <span className="bar"><i style={{ width: `${s.volumePct}%` }} className={s.volumePct > 80 ? 'is-red' : s.volumePct > 50 ? 'is-amber' : ''} /></span>
          </div>
          <p className={`v3d__verdict v3d__verdict--${v.tone}`} role={unplaced > 0 ? 'alert' : undefined}>{v.text}</p>
        </section>

        {editable && (
          <form className="v3d__ai" onSubmit={arrange}>
            <label htmlFor="v3d-text"><Sparkles size={15} /> Умная расстановка</label>
            <div>
              <input id="v3d-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="диван, 10 коробок, 4 шины" />
              <button type="submit" className="btn btn--primary btn--xs"><Wand2 size={14} /> Расставить</button>
            </div>
          </form>
        )}

        {editable && (
          <div className="v3d__catalog">
            {CATALOG_GROUPS.map((g) => (
              <section key={g}>
                <h4>{g}</h4>
                <div className="v3d__tiles">
                  {CATALOG.filter((c) => c.group === g).map((c) => (
                    <button key={c.id} onClick={() => add(c.id)} title={`${c.w}×${c.d}×${c.h} м`}>
                      <i style={{ background: c.color }} />
                      <span>{c.label}<small>{c.w}×{c.d}×{c.h} м</small></span>
                      <Plus size={15} />
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {counts.length > 0 && (
          <div className="v3d__placed">
            <div className="v3d__placed-head">
              <h4>Внутри · {s.count}</h4>
              {editable && <button className="link-btn" onClick={() => { setItems([]); setSelected(null); setUnplaced(0) }}>Очистить</button>}
            </div>
            <ul>
              {counts.map(([id, n]) => <li key={id}><i style={{ background: itemDef(id).color }} /> {itemDef(id).label} <b>× {n}</b></li>)}
            </ul>
          </div>
        )}
      </aside>
    </div>
  )
}
