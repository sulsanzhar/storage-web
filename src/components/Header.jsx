import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, Sparkles, X } from 'lucide-react'
import { NAV_LINKS } from '../data'
import Logo from './Logo'
import LangSwitch from './LangSwitch'
import { useI18n } from '../i18n'

function toNavHref(href) {
  return href.startsWith('#') ? `/${href}` : href
}

export default function Header({ lang, onLang, onAuth }) {
  const { t, tr } = useI18n()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <header className={`header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="container header__inner">
          <Logo />

          <nav className="header__nav" aria-label="Основная навигация">
            {NAV_LINKS.map((l) => (
              <Link key={l.label} to={toNavHref(l.href)} className="header__link">
                {l.ai && <Sparkles size={15} className="text-violet" />}
                {tr(l.label)}
              </Link>
            ))}
          </nav>

          <div className="header__actions">
            <LangSwitch value={lang} onChange={onLang} />
            <button className="btn btn--outline btn--sm" onClick={() => onAuth('login')}>{t('nav.login')}</button>
            <button className="btn btn--primary btn--sm" onClick={() => onAuth('signup')}>{t('nav.signup')}</button>
          </div>

          <button className="header__burger" aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      <div className={`mobile-menu ${open ? 'is-open' : ''}`}>
        <nav className="mobile-menu__nav">
          {NAV_LINKS.map((l) => (
            <Link key={l.label} to={toNavHref(l.href)} onClick={() => setOpen(false)}>
              {l.ai && <Sparkles size={16} className="text-violet" />}
              {tr(l.label)}
            </Link>
          ))}
        </nav>
        <LangSwitch value={lang} onChange={onLang} />
        <div className="mobile-menu__actions">
          <button className="btn btn--outline" onClick={() => { setOpen(false); onAuth('login') }}>{t('nav.login')}</button>
          <button className="btn btn--primary" onClick={() => { setOpen(false); onAuth('signup') }}>{t('nav.signup')}</button>
        </div>
      </div>
    </>
  )
}
