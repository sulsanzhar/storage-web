import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Settings } from 'lucide-react'
import NotifIcon from '../pages/NotifIcon'
import { filterNotifs } from '../pages/notificationsData'
import { useI18n } from '../i18n'

const PANEL_TABS = [
  { id: 'all', labelKey: 'msg.all' },
  { id: 'rentals', labelKey: 'nav.myRentals' },
  { id: 'listings', labelKey: 'nav.myListings' },
  { id: 'messages', labelKey: 'nav.messages' },
]

export default function Notifications({ items, unreadCount, onRead, onReadAll, onClose }) {
  const { t } = useI18n()
  const [tab, setTab] = useState('all')
  const navigate = useNavigate()
  const unread = typeof unreadCount === 'number' ? unreadCount : items.filter((n) => n.unread).length
  const list = filterNotifs(items, tab)

  const go = (to) => {
    onClose()
    navigate(to)
  }
  const open = (n) => {
    if (n.unread) onRead?.(n.id)
    if (n.action) go(n.action.to)
  }

  return (
    <div className="notif" role="dialog" aria-label={t('notif.title')}>
      <div className="notif__head">
        <h3>{t('notif.title')}</h3>
        {unread > 0 && <span className="notif__new">{unread}</span>}
        <button className="notif__read" onClick={() => onReadAll?.()} disabled={!unread}>
          {t('notif.readAll')}
        </button>
        <button className="notif__gear" aria-label={t('notif.setup')} onClick={() => go('/settings?tab=notifications')}>
          <Settings size={17} />
        </button>
      </div>

      <div className="ntabs" role="tablist">
        {PANEL_TABS.map((tb) => (
          <button key={tb.id} role="tab" aria-selected={tab === tb.id} className={tab === tb.id ? 'is-active' : ''} onClick={() => setTab(tb.id)}>
            {t(tb.labelKey)}
            {tb.id === 'all' && unread > 0 && <span className="ntabs__badge ntabs__badge--blue">{unread}</span>}
          </button>
        ))}
      </div>

      <ul className="notif__list">
        {list.length === 0 && <li className="notif__empty">{t('notif.empty')}</li>}
        {list.map((n) => (
          <li key={n.id} className={`nitem ${n.unread ? 'is-unread' : ''}`} onClick={() => n.unread && onRead?.(n.id)}>
            <NotifIcon kind={n.kind} />
            <div className="nitem__body">
              <p className="nitem__title">{n.title}</p>
              <p className="nitem__meta">{n.text}</p>
              {n.action && (
                <div className="nitem__actions">
                  <button className={`btn btn--xs ${n.action.primary ? 'btn--primary' : 'btn--outline'}`} onClick={(e) => { e.stopPropagation(); open(n) }}>
                    {n.action.label}
                  </button>
                </div>
              )}
              <p className="nitem__time">{n.time}</p>
            </div>
            {n.unread && <span className="nitem__dot" aria-label="Не прочитано" />}
          </li>
        ))}
      </ul>

      <button className="notif__all" onClick={() => go('/notifications')}>
        {t('notif.allBtn')} <ArrowRight size={16} />
      </button>
    </div>
  )
}
