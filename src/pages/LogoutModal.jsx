import { useState } from 'react'
import { Check, LogOut } from 'lucide-react'
import Modal from '../components/Modal'

export default function LogoutModal({ open, onCancel, onConfirm }) {
  const [all, setAll] = useState(false)
  return (
    <Modal open={open} onClose={onCancel} labelledBy="logout-title" className="confirm-modal">
      <span className="confirm-modal__icon confirm-modal__icon--blue"><LogOut size={22} /></span>
      <h2 id="logout-title">Выйти из аккаунта?</h2>
      <p className="confirm-modal__text">Черновики объявлений и переписка сохранятся. Чтобы вернуться, войдите по номеру телефона.</p>
      <label className="check logout-all">
        <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
        <span className="box">{all && <Check size={12} strokeWidth={3} />}</span>
        <span>
          <b>Выйти на всех устройствах</b>
          <small>Сейчас активны 3 сессии: MacBook, iPhone, Windows</small>
        </span>
      </label>
      <div className="confirm-modal__actions">
        <button className="btn btn--outline" onClick={onCancel}>Отмена</button>
        <button className="btn btn--danger-solid" onClick={() => onConfirm(all)}><LogOut size={17} /> Выйти</button>
      </div>
    </Modal>
  )
}
