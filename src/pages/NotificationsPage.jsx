import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, Settings } from 'lucide-react'
import { useStore } from '../app/store'
import ProfileShell, { EmptyState } from './ProfileShell'
import NotifIcon from './NotifIcon'
import { DAY_LABELS, filterNotifs, NOTIF_TABS } from './notificationsData'

function unreadLabel(n) {
  if (!n) return 'Всё прочитано'
  const m10 = n % 10
  const m100 = n % 100
  const word = m10 === 1 && m100 !== 11 ? 'непрочитанное' : 'непрочитанных'
  return `${n} ${word}`
}

export default function NotificationsPage() {
  const { notifications, setNotifications } = useStore()
  const navigate = useNavigate()
  const [tab, setTab] = useState('all')
  const unread = notifications.filter((n) => n.unread).length
  const list = filterNotifs(notifications, tab)

  const read = (id) => setNotifications((all) => all.map((n) => (n.id === id ? { ...n, unread: false } : n)))
  const act = (n) => {
    read(n.id)
    navigate(n.action.to)
  }

  return (
    <ProfileShell>
      <div className="profile__head">
        <div>
          <h1>Уведомления</h1>
          <p>{unreadLabel(unread)} · каналы доставки — в <Link to="/settings?tab=notifications" className="text-blue">Настройках</Link></p>
        </div>
        <div className="row-gap">
          <Link to="/settings?tab=notifications" className="btn btn--outline"><Settings size={18} /> Настроить уведомления</Link>
          <button className="btn btn--soft" disabled={!unread} onClick={() => setNotifications((all) => all.map((n) => ({ ...n, unread: false })))}>
            <CheckCheck size={18} /> Отметить все прочитанными
          </button>
        </div>
      </div>

      <div className="subtabs subtabs--notif" role="tablist">
        {NOTIF_TABS.map((t) => {
          const count = t.id === 'all' ? notifications.length : t.id === 'unread' ? unread : null
          return (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-active' : ''} onClick={() => setTab(t.id)}>
              {t.label} {count !== null && <span>{count}</span>}
            </button>
          )
        })}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<Bell size={28} />}
          title={tab === 'unread' ? 'Всё прочитано' : 'Уведомлений пока нет'}
          text="Здесь появятся заявки на бронь, сообщения, напоминания об аренде и статусы модерации."
        />
      ) : (
        Object.keys(DAY_LABELS).map((day) => {
          const group = list.filter((n) => n.day === day)
          if (!group.length) return null
          return (
            <section key={day} className="ngroup">
              <h2>{DAY_LABELS[day]}</h2>
              <ul>
                {group.map((n) => (
                  <li key={n.id} className={`nrow ${n.unread ? 'is-unread' : ''}`} onClick={() => n.unread && read(n.id)}>
                    <NotifIcon kind={n.kind} />
                    <div className="nrow__body">
                      <b>{n.title}</b>
                      <small>{n.text}</small>
                    </div>
                    <time>{n.time}</time>
                    {n.action ? (
                      <button className={`btn btn--sm ${n.action.primary ? 'btn--primary' : 'btn--outline'}`} onClick={(e) => { e.stopPropagation(); act(n) }}>
                        {n.action.label}
                      </button>
                    ) : <span className="nrow__spacer" />}
                    <span className={`nrow__dot ${n.unread ? 'is-on' : ''}`} aria-label={n.unread ? 'Не прочитано' : undefined} />
                  </li>
                ))}
              </ul>
            </section>
          )
        })
      )}
    </ProfileShell>
  )
}
