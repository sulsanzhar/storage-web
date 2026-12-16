import { useState } from 'react'
import { Check, LogOut } from 'lucide-react'
import Modal from '../components/Modal'
import { useI18n } from '../i18n'

export default function LogoutModal({ open, onCancel, onConfirm }) {
  const { t } = useI18n()
  const [all, setAll] = useState(false)
  return (
    <Modal open={open} onClose={onCancel} labelledBy="logout-title" className="confirm-modal">
      <span className="confirm-modal__icon confirm-modal__icon--blue"><LogOut size={22} /></span>
      <h2 id="logout-title">{t('logout.title')}</h2>
      <p className="confirm-modal__text">{t('logout.text')}</p>
      <label className="check logout-all">
        <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
        <span className="box">{all && <Check size={12} strokeWidth={3} />}</span>
        <span>
          <b>{t('logout.all')}</b>
        </span>
      </label>
      <div className="confirm-modal__actions">
        <button className="btn btn--outline" onClick={onCancel}>{t('common.cancel')}</button>
        <button className="btn btn--danger-solid" onClick={() => onConfirm(all)}><LogOut size={17} /> {t('nav.logout')}</button>
      </div>
    </Modal>
  )
}
