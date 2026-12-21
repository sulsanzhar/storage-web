import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Scan } from 'lucide-react'
import { CATEGORIES, FEATURES, SITUATIONS } from '../data'
import Icon from '../components/Icon'
import { fetchFacets } from '../api/catalog'
import { useI18n } from '../i18n'

const CAT_ID_TO_TYPE = {
  garage: 'GARAGE',
  box: 'BOX',
  pantry: 'PANTRY',
  container: 'CONTAINER',
  room: 'ROOM',
  basement: 'BASEMENT',
}

const CAT_ID_TO_SEARCH = {
  garage: 'Гараж',
  box: 'Бокс',
  pantry: 'Кладовая',
  container: 'Контейнер',
  room: 'Комната',
  basement: 'Подвал',
}

export function Features() {
  const { t } = useI18n()
  return (
    <section className="section section--tight">
      <div className="container grid grid--4">
        {FEATURES.map((f, i) => (
          <article key={f.title} className="feature">
            <span className={`icon-box tone-${f.tone}`}><Icon name={f.icon} size={20} /></span>
            <h3>{t(`features.${i}.title`)}</h3>
            <p>{t(`features.${i}.text`)}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

export function Situations() {
  const { t } = useI18n()
  return (
    <section className="section section--situations">
      <div className="container">
        <header className="section-head">
          <h2>{t('situations.title')}</h2>
          <p>{t('situations.sub')}</p>
        </header>
        <div className="grid grid--5">
          {SITUATIONS.map((s, i) => (
            <article key={s.title} className="situation">
              <span className={`icon-box tone-${s.tone}`}><Icon name={s.icon} size={20} /></span>
              <h3>{t(`situations.${i}.title`)}</h3>
              <p>{t(`situations.${i}.text`)}</p>
              <span className={`situation__need tone-text-${s.tone}`}>
                <Scan size={13} /> {t(`situations.${i}.need`)}
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Categories({ active, onSelect }) {
  const { t, tr } = useI18n()
  const navigate = useNavigate()
  const [counts, setCounts] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchFacets('Almaty', { signal: controller.signal })
      .then((res) => {
        if (res?.byType) setCounts(res.byType)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  return (
    <section className="section pattern-bg" id="categories">
      <div className="container">
        <header className="section-head section-head--narrow">
          <h2>{t('categories.title')}</h2>
          <p>{t('categories.sub')}</p>
        </header>
        <div className="grid grid--6">
          {CATEGORIES.map((c) => {
            const typeCode = CAT_ID_TO_TYPE[c.id]
            const liveCount = counts && typeCode ? t('categories.places', { n: counts[typeCode] ?? 0 }) : c.count
            return (
              <button
                key={c.id}
                className={`category ${active === c.id ? 'is-active' : ''}`}
                aria-pressed={active === c.id}
                onClick={() => {
                  onSelect?.(c.id)
                  const ruType = CAT_ID_TO_SEARCH[c.id]
                  navigate(ruType ? `/search?type=${encodeURIComponent(ruType)}` : '/search')
                }}
              >
                <span className="icon-box icon-box--lg"><Icon name={c.icon} size={22} /></span>
                <strong>{tr(c.title)}</strong>
                <small>{liveCount}</small>
                <span className="link-arrow">{t('categories.watch')} <ArrowRight size={15} /></span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
