import { useState } from 'react'
import { ArrowRight, Mail, MapPin, MessageSquare, Minus, Phone, Plus, Search, Send, Video } from 'lucide-react'
import { FAQ, FOOTER_COLUMNS } from '../data'
import Icon from '../components/Icon'
import Logo from '../components/Logo'
import LangSwitch from '../components/LangSwitch'
import { CornerOrnament } from '../components/Ornament'

function Instagram({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  )
}

export function Faq() {
  const [open, setOpen] = useState(() => new Set([0]))
  const allOpen = open.size === FAQ.length

  const toggle = (i) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })

  const toggleAll = () => setOpen(allOpen ? new Set() : new Set(FAQ.map((_, i) => i)))

  return (
    <section className="section pattern-bg section--faq" id="faq">
      <div className="container faq">
        <div className="faq__aside">
          <span className="pill pill--blue">FAQ</span>
          <h2>Популярные вопросы</h2>
          <p>Коротко о поиске, бронировании, оплате и размещении помещений.</p>
          <button className="btn btn--primary btn--sm" onClick={toggleAll}>
            {allOpen ? 'Свернуть ответы' : 'Все вопросы'} <ArrowRight size={17} />
          </button>
          <div className="support">
            <span className="icon-box tone-blue"><MessageSquare size={20} /></span>
            <h3>Не нашли ответ?</h3>
            <p>Напишите в поддержку — поможем с поиском, бронированием или размещением.</p>
            <a href="mailto:hello@storagespaces.kz" className="btn btn--outline btn--sm"><MessageSquare size={17} /> Написать в поддержку</a>
          </div>
        </div>

        <div className="faq__list">
          {FAQ.map((item, i) => {
            const isOpen = open.has(i)
            return (
              <div key={item.q} className={`faq-item ${isOpen ? 'is-open' : ''}`}>
                <button className="faq-item__q" aria-expanded={isOpen} onClick={() => toggle(i)}>
                  {item.q}
                  <span className="faq-item__toggle">{isOpen ? <Minus size={16} /> : <Plus size={16} />}</span>
                </button>
                <div className="faq-item__a" role="region">
                  <div><p>{item.a}</p></div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export function Cta() {
  return (
    <section className="section pattern-bg section--cta">
      <div className="container">
        <div className="cta">
          <CornerOrnament className="cta__corner cta__corner--tl" />
          <CornerOrnament className="cta__corner cta__corner--br" />
          <span className="pill pill--white"><Icon name="garage" size={14} /> Storage Spaces</span>
          <h2>Найдите место для ваших вещей</h2>
          <p>Тысячи квадратных метров свободного пространства могут находиться прямо рядом с вами.</p>
          <div className="cta__actions">
            <a href="#top" className="btn btn--white btn--lg"><Search size={18} /> Найти помещение</a>
            <a href="#owners" className="btn btn--ghost btn--lg"><Plus size={18} /> Сдать помещение</a>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Footer({ lang, onLang }) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <Logo dark />
            <p>P2P-платформа для поиска и аренды частных мест хранения.</p>
            <ul className="footer__contacts">
              <li><Phone size={16} /> <a href="tel:+77000000000">+7 (700) 000-00-00</a></li>
              <li><Mail size={16} /> <a href="mailto:hello@storagespaces.kz">hello@storagespaces.kz</a></li>
              <li><MapPin size={16} /> Алматы, Казахстан</li>
            </ul>
            <div className="footer__social">
              <a href="#instagram" aria-label="Instagram"><Instagram size={18} /></a>
              <a href="#telegram" aria-label="Telegram"><Send size={18} /></a>
              <a href="#whatsapp" aria-label="WhatsApp"><Phone size={18} /></a>
              <a href="#youtube" aria-label="YouTube"><Video size={18} /></a>
            </div>
          </div>
          {FOOTER_COLUMNS.map((col) => (
            <nav key={col.title} className="footer__col" aria-label={col.title}>
              <h4>{col.title}</h4>
              <ul>
                {col.links.map((l) => <li key={l}><a href="#top">{l}</a></li>)}
              </ul>
            </nav>
          ))}
        </div>
        <div className="footer__bottom">
          <span>© 2026 Storage Spaces</span>
          <LangSwitch value={lang} onChange={onLang} dark />
        </div>
      </div>
    </footer>
  )
}
