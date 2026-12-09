import { NavLink } from 'react-router-dom'
import { Bell, Check, LogOut, MessageSquare, Phone, Settings, User } from 'lucide-react'
import Avatar from '../components/Avatar'
import { CornerOrnament } from '../components/Ornament'
import { useStore } from '../app/store'

export default function ProfileShell({ children }) {
  const { user, chats, notifUnread, logout } = useStore()
  const unreadChats = chats.reduce((n, c) => n + (c.archived ? 0 : c.unread), 0)

  return (
    <div className="page pattern-bg">
      <CornerOrnament className="page-corner page-corner--left" />
      <CornerOrnament className="page-corner page-corner--right" />
      <div className="container page__inner profile">
        <aside className="profile__side">
          <div className="pcard">
            <Avatar name={user.name} photo={user.photo} className="avatar--xl" />
            <div className="pcard__text">
              <strong>{user.name}</strong>
              <small>{user.phone}</small>
            </div>
            <div className="pcard__badges">
              <span className="pbadge pbadge--green"><Phone size={13} /> Телефон <Check size={12} strokeWidth={3} /></span>
              <span className="pbadge">★ {user.rating ?? 4.9}</span>
            </div>
          </div>
          <nav className="pmenu" aria-label="Профиль">
            <NavLink to="/profile" className={({ isActive }) => (isActive ? 'is-active' : '')}><User size={19} /> Мой профиль</NavLink>
            <NavLink to="/messages"><MessageSquare size={19} /> Сообщения {unreadChats > 0 && <span className="pmenu__badge">{unreadChats}</span>}</NavLink>
            <NavLink to="/notifications" className={({ isActive }) => (isActive ? 'is-active' : '')}><Bell size={19} /> Уведомления {notifUnread > 0 && <span className="pmenu__badge">{notifUnread}</span>}</NavLink>
            <NavLink to="/settings" className={({ isActive }) => (isActive ? 'is-active' : '')}><Settings size={19} /> Настройки</NavLink>
            <hr />
            <button onClick={logout}><LogOut size={19} /> Выйти</button>
          </nav>
        </aside>
        <div className="profile__main">{children}</div>
      </div>
    </div>
  )
}

export function EmptyState({ icon, tone = 'blue', title, text, action }) {
  return (
    <div className="pempty">
      <span className={`pempty__icon pempty__icon--${tone}`}><span>{icon}</span></span>
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  )
}
