import { useCallback, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import useClickOutside from '../components/useClickOutside'

export default function FilterChip({ label, value, active, options, selected, onChange, multi = false }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, open, close)

  const pick = (id) => {
    if (!multi) {
      onChange(id)
      close()
      return
    }
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  }

  return (
    <div className="qf" ref={ref}>
      <button className={`qf__btn ${active ? 'is-active' : ''}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="qf__label">{label}:</span> <b>{value}</b> <ChevronDown size={16} />
      </button>
      {open && (
        <div className="pop qf__pop" role="listbox" aria-multiselectable={multi}>
          {options.map((o) => {
            const on = multi ? selected.includes(o.id) : selected === o.id
            return (
              <button key={o.id} role="option" aria-selected={on} className={on ? 'is-on' : ''} onClick={() => pick(o.id)}>
                {multi && <span className={`box ${on ? 'is-on' : ''}`}>{on && <Check size={12} strokeWidth={3} />}</span>}
                <span className="qf__opt">{o.label}</span>
                {!multi && on && <Check size={15} />}
              </button>
            )
          })}
          {multi && (
            <div className="qf__foot">
              <button onClick={() => onChange([])}>Любой</button>
              <button className="qf__done" onClick={close}>Готово</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
