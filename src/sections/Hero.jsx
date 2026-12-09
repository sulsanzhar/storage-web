import { useRef, useState } from 'react'
import { ArrowRight, Calendar, Check, ChevronDown, Map, MapPin, Scan, Search, Sparkles, Star, Users } from 'lucide-react'
import heroImg from '../assets/hero.jpg'
import { CITIES, DISTRICTS, SIZES } from '../data'
import Dropdown from '../components/Dropdown'
import { CornerOrnament } from '../components/Ornament'

function formatDate(iso) {
  const [y, m, d] = iso.split('-')
  return `с ${d}.${m}.${y}`
}

export default function Hero({ onSearch }) {
  const [city, setCity] = useState('Алматы')
  const [district, setDistrict] = useState('Бостандыкский район')
  const [date, setDate] = useState('2026-10-05')
  const [size, setSize] = useState('3–5 м²')
  const dateRef = useRef(null)

  const submit = (e) => {
    e.preventDefault()
    onSearch?.({ city, district, date, size })
  }

  return (
    <section className="hero" id="top">
      <div className="hero__blob hero__blob--1" />
      <div className="hero__blob hero__blob--2" />
      <CornerOrnament className="hero__corner hero__corner--left" />
      <CornerOrnament className="hero__corner hero__corner--right" />

      <div className="container hero__grid">
        <div className="hero__content">
          <span className="pill">
            <Users size={14} /> P2P-платформа частных мест хранения
          </span>
          <h1 className="hero__title">
            <span className="hero__title-line">Найдите место для хранения</span>{' '}
            <span className="text-blue">рядом с вами</span>
          </h1>
          <p className="hero__lead">
            Арендуйте свободные кладовые, гаражи и другие помещения напрямую у владельцев.
          </p>
          <dl className="hero__stats">
            <div>
              <dt>1 200+</dt>
              <dd>мест для хранения</dd>
            </div>
            <div>
              <dt>8 районов</dt>
              <dd>Алматы на карте</dd>
            </div>
            <div>
              <dt>★ 4.9</dt>
              <dd>средний рейтинг</dd>
            </div>
          </dl>
        </div>

        <div className="hero__visual">
          <div className="hero__photo">
            <img src={heroImg} alt="Мужчина несёт коробки к боксу для хранения" />
          </div>
          <div className="float-card float-card--ai">
            <span className="float-card__head">
              <span className="ai-dot"><Sparkles size={13} /></span>
              AI Space Fit
            </span>
            <strong>около 3–4 м²</strong>
            <small>для 8 коробок и велосипеда</small>
          </div>
          <div className="float-card float-card--rating">
            <span className="float-card__star"><Star size={20} /></span>
            <span>
              <strong>4.9 из 5</strong>
              <small>2 400+ отзывов арендаторов</small>
            </span>
          </div>
          <div className="float-card float-card--booked">
            <span className="check-dot"><Check size={14} strokeWidth={3} /></span>
            Бронирование подтверждено
          </div>
        </div>
      </div>

      <div className="container">
        <form className="search" onSubmit={submit}>
          <Dropdown icon={<MapPin size={19} />} label="Город" value={city} options={CITIES} onChange={setCity} />
          <Dropdown icon={<Map size={19} />} label="Район / адрес" value={district} options={DISTRICTS} onChange={setDistrict} />
          <label className="field field--date">
            <span className="field__btn">
              <span className="field__icon"><Calendar size={19} /></span>
              <span className="field__body">
                <span className="field__label">Дата начала аренды</span>
                <span className="field__value">{formatDate(date)}</span>
              </span>
              <ChevronDown size={18} className="field__chev" />
            </span>
            <input
              ref={dateRef}
              type="date"
              value={date}
              min="2026-01-01"
              onChange={(e) => e.target.value && setDate(e.target.value)}
              onClick={() => dateRef.current?.showPicker?.()}
              aria-label="Дата начала аренды"
            />
          </label>
          <Dropdown icon={<Scan size={19} />} label="Примерный размер" value={size} options={SIZES} onChange={setSize} />
          <button type="submit" className="btn btn--primary search__submit">
            <Search size={19} /> Найти помещение
          </button>
        </form>

        <p className="hero__ai-hint">
          <span className="ai-dot ai-dot--lg"><Sparkles size={15} /></span>
          Не знаете, какой размер нужен?
          <a href="#ai">Подобрать с AI <ArrowRight size={16} /></a>
        </p>
      </div>
    </section>
  )
}
