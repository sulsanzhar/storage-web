import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Bell, Check, ChevronDown, Home, KeyRound, LogOut, Menu, MessageSquare, Plus, Settings, ShieldCheck, Sparkles, User, X } from 'lucide-react'
import { currentRoleFromToken } from '../api/listings'
import Logo from '../components/Logo'
import Avatar from '../components/Avatar'
import useClickOutside from '../components/useClickOutside'
import Notifications from './Notifications'
import { APP_NAV } from './appData'
import { shortName } from './spaceFit'
import { useI18n } from '../i18n'

const LANGS = ['RU', 'KZ', 'EN']

export default function AppHeader({ user, lang, onLang, notifications, notifUnread, onReadNotif, onReadAllNotifs, onOpenAi, onLogout }) {
  const { t, tr } = useI18n()
  const [menu, setMenu] = useState(null)
  const [scrolled, setScrolled] = useState(false)
  const notifRef = useRef(null)
  const userRef = useRef(null)
  const langRef = useRef(null)

  const close = useCallback(() => setMenu(null), [])
  useClickOutside(notifRef, menu === 'notif', close)
  useClickOutside(userRef, menu === 'user', close)
  useClickOutside(langRef, menu === 'lang', close)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = menu === 'mobile' ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menu])

  const { pathname } = useLocation()
  const roleLabel = /^\/(profile|settings|notifications)/.test(pathname) ? `${tr(user.role)} · ${t('nav.ownerMode')}` : tr(user.role)
  const toggle = (name) => setMenu((m) => (m === name ? null : name))
  const unread = typeof notifUnread === 'number' ? notifUnread : notifications.filter((n) => n.unread).length

  return (
    <>
      <header className={`header header--app ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="container header__inner">
          <Logo />

          <nav className="header__nav" aria-label="Основная навигация">
            {APP_NAV.map((l) =>
              l.section ? (
                <Link key={l.label} to={l.to} className="header__link">{tr(l.label)}</Link>
              ) : (
                <NavLink key={l.label} to={l.to} end={l.end} className={({ isActive }) => `header__link ${isActive || (l.to === '/profile' && /^\/(settings|notifications)/.test(pathname)) ? 'is-active' : ''}`}>{tr(l.label)}</NavLink>
              ),
            )}
          </nav>

          <div className="app-actions">
            <div className="pop-wrap" ref={langRef}>
              <button className="lang-select" aria-haspopup="listbox" aria-expanded={menu === 'lang'} onClick={() => toggle('lang')}>
                {lang} <ChevronDown size={16} />
              </button>
              {menu === 'lang' && (
                <ul className="pop pop--lang" role="listbox">
                  {LANGS.map((l) => (
                    <li key={l}>
                      <button role="option" aria-selected={l === lang} onClick={() => { onLang(l); close() }}>
                        {l} {l === lang && <Check size={15} />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button className="btn btn--ai" onClick={onOpenAi}>
              <Sparkles size={17} /> <span>{t('nav.ai')}</span>
            </button>

            <div className="pop-wrap" ref={notifRef}>
              <button
                className={`bell ${menu === 'notif' ? 'is-open' : ''}`}
                aria-label={`Уведомления${unread ? `, новых: ${unread}` : ''}`}
                aria-expanded={menu === 'notif'}
                onClick={() => toggle('notif')}
              >
                <Bell size={19} />
                {unread > 0 && <span className="bell__badge">{unread}</span>}
              </button>
              {menu === 'notif' && (
                <Notifications
                  items={notifications}
                  unreadCount={unread}
                  onRead={onReadNotif}
                  onReadAll={onReadAllNotifs}
                  onClose={close}
                />
              )}
            </div>

            <div className="pop-wrap" ref={userRef}>
              <button className="user-btn" aria-haspopup="menu" aria-expanded={menu === 'user'} onClick={() => toggle('user')}>
                <Avatar name={user.name} photo={user.photo} />
                <span className="user-btn__text">
                  <strong>{shortName(user.name)}</strong>
                  <small>{roleLabel}</small>
                </span>
                <ChevronDown size={16} className="user-btn__chev" />
              </button>
              {menu === 'user' && (
                <div className="pop pop--user" role="menu">
                  <div className="pop__user">
                    <Avatar name={user.name} photo={user.photo} className="avatar--sm" />
                    <span>
                      <strong>{user.name}</strong>
                      <small>{user.phone}</small>
                    </span>
                  </div>
                  <Link role="menuitem" to="/profile?tab=rentals" onClick={close}><KeyRound size={16} /> {t('nav.myRentals')}</Link>
                  <Link role="menuitem" to="/profile?tab=listings" onClick={close}><Plus size={16} /> {t('nav.myListings')}</Link>
                  <Link role="menuitem" to="/notifications" onClick={close}><Bell size={16} /> {t('nav.notifications')}</Link>
                  <Link role="menuitem" to="/profile" onClick={close}><User size={16} /> {t('nav.profile')}</Link>
                  <Link role="menuitem" to="/messages" onClick={close}><MessageSquare size={16} /> {t('nav.messages')}</Link>
                  <Link role="menuitem" to="/settings" onClick={close}><Settings size={16} /> {t('nav.settings')}</Link>
                  {['ADMIN', 'MODERATOR'].includes(currentRoleFromToken()) && <Link role="menuitem" to="/moderation" onClick={close}><ShieldCheck size={16} /> {t('nav.moderation')}</Link>}
                  {currentRoleFromToken() === 'ADMIN' && <Link role="menuitem" to="/admin" onClick={close}><Settings size={16} /> {t('nav.admin')}</Link>}
                  <button role="menuitem" className="pop__danger" onClick={onLogout}><LogOut size={16} /> {t('nav.logout')}</button>
                </div>
              )}
            </div>

            <button className="header__burger" aria-label={menu === 'mobile' ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={menu === 'mobile'} onClick={() => toggle('mobile')}>
              {menu === 'mobile' ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        <div className={`mobile-menu ${menu === 'mobile' ? 'is-open' : ''}`}>
          <div className="pop__user">
            <Avatar name={user.name} photo={user.photo} className="avatar--sm" />
            <span><strong>{user.name}</strong><small>{user.role}</small></span>
          </div>
          <nav className="mobile-menu__nav">
            {APP_NAV.map((l) => (
              <Link key={l.label} to={l.to} onClick={close}>{l.label === 'Главная' && <Home size={16} />}{tr(l.label)}</Link>
            ))}
          </nav>
          <div className="mobile-menu__actions">
            <button className="btn btn--ai" onClick={() => { close(); onOpenAi() }}><Sparkles size={17} /> {t('nav.ai')}</button>
            <button className="btn btn--outline" onClick={onLogout}><LogOut size={17} /> {t('nav.logout')}</button>
          </div>
        </div>
      </header>
      {menu === 'notif' && <div className="page-dim" aria-hidden="true" />}
    </>
  )
}
