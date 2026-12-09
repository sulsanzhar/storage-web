import { Trash2 } from 'lucide-react'
import Modal from '../components/Modal'

export default function ConfirmModal({ open, title, text, confirmLabel, icon, onCancel, onConfirm, children, disabled = false }) {
  return (
    <Modal open={open} onClose={onCancel} labelledBy="confirm-title" className="confirm-modal">
      <span className="confirm-modal__icon">{icon || <Trash2 size={22} />}</span>
      <h2 id="confirm-title">{title}</h2>
      {text && <p className="confirm-modal__text">{text}</p>}
      {children}
      <div className="confirm-modal__actions">
        <button className="btn btn--outline" onClick={onCancel}>Отмена</button>
        <button className="btn btn--danger-solid" onClick={onConfirm} disabled={disabled}><Trash2 size={17} /> {confirmLabel}</button>
      </div>
    </Modal>
  )
}
