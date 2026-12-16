import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { useI18n } from '../i18n'

export default function Dropdown({ icon, label, value, options, onChange, className = '', inline = false }) {
  const { tr } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div className={`field ${inline ? 'field--inline' : ''} ${open ? 'is-open' : ''} ${className}`} ref={ref}>
      <button type="button" className="field__btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="field__icon">{icon}</span>
        <span className="field__body">
          {label && <span className="field__label">{label}</span>}
          <span className="field__value">
            {tr(value)}
            {inline && <ChevronDown size={16} className="field__chev" />}
          </span>
        </span>
        {!inline && <ChevronDown size={18} className="field__chev" />}
      </button>
      {open && (
        <ul className="field__menu" role="listbox">
          {options.map((o) => (
            <li key={o}>
              <button
                type="button"
                role="option"
                aria-selected={o === value}
                className={o === value ? 'is-active' : ''}
                onClick={() => {
                  onChange(o)
                  setOpen(false)
                }}
              >
                {tr(o)}
                {o === value && <Check size={16} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
