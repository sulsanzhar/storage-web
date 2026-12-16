import { useRef, useState } from 'react'
import { ArrowRight, Calendar, Check, ChevronDown, Map, MapPin, Scan, Search, Sparkles, Star, Users } from 'lucide-react'
import heroImg from '../assets/hero.jpg'
import { CITIES, DISTRICTS, SIZES } from '../data'
import Dropdown from '../components/Dropdown'
import { CornerOrnament } from '../components/Ornament'
import { useI18n } from '../i18n'

export default function Hero({ onSearch }) {
  const { t } = useI18n()
  const [city, setCity] = useState('Алматы')
  const [district, setDistrict] = useState('Бостандыкский район')
  const [date, setDate] = useState('2026-10-05')
  const [size, setSize] = useState('3–5 м²')
  const dateRef = useRef(null)

  const formatDate = (iso) => {
    const [y, m, d] = iso.split('-')
    return t('hero.fromDate', { date: `${d}.${m}.${y}` })
  }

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
            <Users size={14} /> {t('hero.pill')}
          </span>
          <h1 className="hero__title">
            <span className="hero__title-line">{t('hero.title1')}</span>{' '}
            <span className="text-blue">{t('hero.title2')}</span>
          </h1>
          <p className="hero__lead">
            {t('hero.lead')}
          </p>
          <dl className="hero__stats">
            <div>
              <dt>1 200+</dt>
              <dd>{t('hero.stat1')}</dd>
            </div>
            <div>
              <dt>{t('hero.stat2dt')}</dt>
              <dd>{t('hero.stat2')}</dd>
            </div>
            <div>
              <dt>★ 4.9</dt>
              <dd>{t('hero.stat3')}</dd>
            </div>
          </dl>
        </div>

        <div className="hero__visual">
          <div className="hero__photo">
            <img src={heroImg} alt={t('hero.title1')} />
          </div>
          <div className="float-card float-card--ai">
            <span className="float-card__head">
              <span className="ai-dot"><Sparkles size={13} /></span>
              AI Space Fit
            </span>
            <strong>{t('hero.floatAiVal')}</strong>
            <small>{t('hero.floatAiSub')}</small>
          </div>
          <div className="float-card float-card--rating">
            <span className="float-card__star"><Star size={20} /></span>
            <span>
              <strong>{t('hero.floatRating')}</strong>
              <small>{t('hero.floatReviews')}</small>
            </span>
          </div>
          <div className="float-card float-card--booked">
            <span className="check-dot"><Check size={14} strokeWidth={3} /></span>
            {t('hero.floatBooked')}
          </div>
        </div>
      </div>

      <div className="container">
        <form className="search" onSubmit={submit}>
          <Dropdown icon={<MapPin size={19} />} label={t('hero.city')} value={city} options={CITIES} onChange={setCity} />
          <Dropdown icon={<Map size={19} />} label={t('hero.district')} value={district} options={DISTRICTS} onChange={setDistrict} />
          <label className="field field--date">
            <span className="field__btn">
              <span className="field__icon"><Calendar size={19} /></span>
              <span className="field__body">
                <span className="field__label">{t('hero.startDate')}</span>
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
              aria-label={t('hero.startDate')}
            />
          </label>
          <Dropdown icon={<Scan size={19} />} label={t('hero.approxSize')} value={size} options={SIZES} onChange={setSize} />
          <button type="submit" className="btn btn--primary search__submit">
            <Search size={19} /> {t('hero.findBtn')}
          </button>
        </form>

        <p className="hero__ai-hint">
          <span className="ai-dot ai-dot--lg"><Sparkles size={15} /></span>
          {t('hero.aiHint')}
          <a href="#ai">{t('hero.aiLink')} <ArrowRight size={16} /></a>
        </p>
      </div>
    </section>
  )
}
