import { useEffect, useState } from 'react'
import { ArrowUpDown, Clock, Flame, Plug, ShieldCheck, Video, X } from 'lucide-react'
import Modal from '../components/Modal'
import { searchListings } from '../api/catalog'
import { ACCESS_OPTIONS, AMENITIES } from './listings'
import { placesWord } from './filters'
import { filtersToApiParams } from './mappers'

const AMEN_ICONS = { heat: Flame, h24: Clock, video: Video, lift: ArrowUpDown, security: ShieldCheck, power: Plug }
const ADV_RESET = { amen: [], access: 'any', verified: false, instant: false }

function Toggle({ checked, onChange, label, hint, id }) {
  return (
    <label className="switch-row" htmlFor={id}>
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" aria-hidden="true" />
    </label>
  )
}

export default function FiltersModal({ open, filters, bbox, onClose, onApply }) {
  const [draft, setDraft] = useState(filters)
  const [count, setCount] = useState(null)

  useEffect(() => {
    if (open) setDraft(filters)
  }, [open, filters])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      const apiParams = filtersToApiParams(draft, { page: 1, limit: 1, bbox })
      searchListings(apiParams, { signal: controller.signal })
        .then((res) => setCount(res.meta?.total ?? 0))
        .catch(() => {})
    }, 150)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, draft, bbox])

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const toggleAmen = (id) => set({ amen: draft.amen.includes(id) ? draft.amen.filter((a) => a !== id) : [...draft.amen, id] })

  return (
    <Modal open={open} onClose={onClose} labelledBy="filters-title" className="filters">
      <div className="filters__head">
        <div>
          <h2 id="filters-title">Расширенные фильтры</h2>
          <p>Тип, площадь, срок и цена — в быстрых фильтрах над списком</p>
        </div>
        <button className="modal__close modal__close--inline" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      </div>

      <section className="filters__group">
        <h3>Условия и удобства</h3>
        <div className="amen-grid">
          {AMENITIES.map((a) => {
            const AIcon = AMEN_ICONS[a.id]
            const on = draft.amen.includes(a.id)
            return (
              <button key={a.id} className={`amen ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => toggleAmen(a.id)}>
                <AIcon size={19} /> {a.label}
              </button>
            )
          })}
        </div>
      </section>

      <section className="filters__group">
        <h3>Доступ к помещению</h3>
        <div className="radios" role="radiogroup">
          {ACCESS_OPTIONS.map((o) => (
            <label key={o.id} className="radio">
              <input type="radio" name="access" checked={draft.access === o.id} onChange={() => set({ access: o.id })} />
              <span className="radio__dot" aria-hidden="true" />
              <span>
                <strong>{o.label}</strong>
                <small>{o.hint}</small>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="filters__group">
        <h3>Владелец</h3>
        <Toggle id="f-verified" label="Только проверенные владельцы" hint="Подтверждён телефон и ИИН" checked={draft.verified} onChange={(v) => set({ verified: v })} />
        <Toggle id="f-instant" label="Мгновенное подтверждение брони" hint="Без ожидания ответа владельца" checked={draft.instant} onChange={(v) => set({ instant: v })} />
      </section>

      <div className="filters__foot">
        <button className="link-btn" onClick={() => set(ADV_RESET)}>Сбросить всё</button>
        <button className="btn btn--primary" onClick={() => onApply(draft)}>
          {count === null ? 'Применить' : `Показать ${count} ${placesWord(count)}`}
        </button>
      </div>
    </Modal>
  )
}
