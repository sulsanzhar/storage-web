import { useState } from 'react'
import { ArrowRight, Clock, MapPin, Scan, Search, Sparkles } from 'lucide-react'
import Dropdown from '../components/Dropdown'
import Icon from '../components/Icon'
import heroBg from '../assets/hero-bg.jpg'
import { DEMO_QUERY, SEARCH_OPTIONS } from './appData'
import { useI18n } from '../i18n'

export default function AppHero({ onOpenAi, onSearch }) {
  const { t } = useI18n()
  const [type, setType] = useState('Гараж')
  const [place, setPlace] = useState('Алматы, Медеуский')
  const [area, setArea] = useState('от 6 до 10 м²')
  const [term, setTerm] = useState('3 месяца')

  const submit = (e) => {
    e.preventDefault()
    onSearch({ type, place, area, term })
  }

  return (
    <section className="app-hero" id="top" style={{ '--hero-bg': `url(${heroBg})` }}>
      <div className="container app-hero__grid">
        <div className="app-hero__content">
          <button className="glass-pill" onClick={() => onOpenAi()}>
            <Sparkles size={15} /> {t('apphero.pill')}
          </button>
          <h1>{t('apphero.h1a')}<br />{t('apphero.h1b')}</h1>
          <p className="app-hero__lead">{t('apphero.lead')}</p>
        </div>

        <aside className="ai-glass">
          <div className="ai-glass__head">
            <span className="ai-glass__icon"><Sparkles size={22} /></span>
            <span>
              <strong>{t('apphero.aiTitle')}</strong>
              <small>{t('apphero.aiSub')}</small>
            </span>
          </div>
          <div className="ai-glass__msg">
            <small>{t('apphero.you')}</small>
            <p>{DEMO_QUERY}</p>
          </div>
          <div className="ai-glass__msg ai-glass__msg--ai">
            <small>AI Space Fit</small>
            <p>{t('apphero.aiReply')}</p>
          </div>
          <button className="btn btn--white btn--block" onClick={() => onOpenAi(DEMO_QUERY)}>
            {t('apphero.aiBtn')} <ArrowRight size={17} />
          </button>
        </aside>

        <form className="app-search" onSubmit={submit}>
          <Dropdown inline icon={<Icon name="garage" size={21} />} label={t('apphero.type')} value={type} options={SEARCH_OPTIONS.type} onChange={setType} />
          <Dropdown inline icon={<MapPin size={21} />} label={t('apphero.place')} value={place} options={SEARCH_OPTIONS.place} onChange={setPlace} />
          <Dropdown inline icon={<Scan size={21} />} label={t('apphero.area')} value={area} options={SEARCH_OPTIONS.area} onChange={setArea} />
          <Dropdown inline icon={<Clock size={21} />} label={t('apphero.term')} value={term} options={SEARCH_OPTIONS.term} onChange={setTerm} />
          <button type="submit" className="btn btn--primary app-search__submit">
            <Search size={19} /> {t('apphero.submit')}
          </button>
        </form>

        <dl className="app-stats">
          <div><dt>1 240+</dt><dd>{t('apphero.stat1')}</dd></div>
          <div><dt>от 15 000 ₸</dt><dd>{t('apphero.stat2')}</dd></div>
          <div><dt>4.9 ★</dt><dd>{t('apphero.stat3')}</dd></div>
          <div><dt>24/7</dt><dd>{t('apphero.stat4')}</dd></div>
        </dl>
      </div>
    </section>
  )
}
