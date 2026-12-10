import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Settings } from 'lucide-react'
import NotifIcon from '../pages/NotifIcon'
import { filterNotifs } from '../pages/notificationsData'

const PANEL_TABS = [
  { id: 'all', label: 'Все' },
  { id: 'rentals', label: 'Аренды' },
  { id: 'listings', label: 'Объявления' },
  { id: 'messages', label: 'Сообщения' },
]

export default function Notifications({ items, unreadCount, onRead, onReadAll, onClose }) {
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
    <div className="notif" role="dialog" aria-label="Уведомления">
      <div className="notif__head">
        <h3>Уведомления</h3>
        {unread > 0 && <span className="notif__new">{unread} {unread === 1 ? 'новое' : 'новых'}</span>}
        <button className="notif__read" onClick={() => onReadAll?.()} disabled={!unread}>
          Прочитать все
        </button>
        <button className="notif__gear" aria-label="Настройки уведомлений" onClick={() => go('/settings?tab=notifications')}>
          <Settings size={17} />
        </button>
      </div>

      <div className="ntabs" role="tablist">
        {PANEL_TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
            {t.id === 'all' && unread > 0 && <span className="ntabs__badge ntabs__badge--blue">{unread}</span>}
          </button>
        ))}
      </div>

      <ul className="notif__list">
        {list.length === 0 && <li className="notif__empty">Здесь пока пусто</li>}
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
        Все уведомления <ArrowRight size={16} />
      </button>
    </div>
  )
}
