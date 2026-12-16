import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, Settings } from 'lucide-react'
import { useStore } from '../app/store'
import ProfileShell, { EmptyState } from './ProfileShell'
import NotifIcon from './NotifIcon'
import { DAY_LABELS, filterNotifs, NOTIF_TABS } from './notificationsData'
import { useI18n } from '../i18n'

export default function NotificationsPage() {
  const { t, tr } = useI18n()
  const { notifications, notifUnread, markNotificationRead, markAllNotificationsRead } = useStore()
  const navigate = useNavigate()
  const [tab, setTab] = useState('all')
  const unread = notifUnread
  const list = filterNotifs(notifications, tab)

  const read = (id) => markNotificationRead(id)
  const act = (n) => {
    if (n.unread) read(n.id)
    navigate(n.action.to)
  }

  return (
    <ProfileShell>
      <div className="profile__head">
        <div>
          <h1>{t('notif.title')}</h1>
          <p>{unread ? `${unread} ${t('msg.unread').toLowerCase()}` : t('notif.allDone')} · <Link to="/settings?tab=notifications" className="text-blue">{t('nav.settings')}</Link></p>
        </div>
        <div className="row-gap">
          <Link to="/settings?tab=notifications" className="btn btn--outline"><Settings size={18} /> {t('notif.setup')}</Link>
          <button className="btn btn--soft" disabled={!unread} onClick={() => markAllNotificationsRead()}>
            <CheckCheck size={18} /> {t('notif.markAll')}
          </button>
        </div>
      </div>

      <div className="subtabs subtabs--notif" role="tablist">
        {NOTIF_TABS.map((tb) => {
          const count = tb.id === 'all' ? notifications.length : tb.id === 'unread' ? unread : null
          return (
            <button key={tb.id} role="tab" aria-selected={tab === tb.id} className={tab === tb.id ? 'is-active' : ''} onClick={() => setTab(tb.id)}>
              {tr(tb.label)} {count !== null && <span>{count}</span>}
            </button>
          )
        })}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<Bell size={28} />}
          title={tab === 'unread' ? t('notif.allDone') : t('notif.none')}
          text={t('notif.empty')}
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
