import { Link } from 'react-router-dom'
import { Clock, Plus, TrendingUp, Wallet } from 'lucide-react'
import warehouseImg from '../assets/warehouse.jpg'
import { OWNER_STEPS, OWNER_TYPES } from '../data'
import Icon from '../components/Icon'
import { useI18n } from '../i18n'

export function Owners() {
  const { t, tr } = useI18n()
  return (
    <section className="section section--owners" id="owners">
      <div className="container">
        <div className="owners">
          <div className="owners__media">
            <img src={warehouseImg} alt={t('owners.title')} loading="lazy" />
            <div className="income">
              <span className="income__label"><span className="income__icon"><Wallet size={14} /></span> {t('owners.incomeLabel')}</span>
              <strong>+ 75 000 ₸</strong>
              <span className="income__trend"><TrendingUp size={14} /> {t('owners.incomeTrend')}</span>
            </div>
          </div>
          <div className="owners__body">
            <span className="pill pill--white"><Wallet size={13} /> {t('owners.badge')}</span>
            <h2>{t('owners.title')}</h2>
            <p className="owners__lead">{t('owners.lead')}</p>
            <p className="owners__caption">{t('owners.canList')}</p>
            <ul className="owners__types">
              {OWNER_TYPES.map((ot) => (
                <li key={ot.label}><Icon name={ot.icon} size={15} /> {tr(ot.label)}</li>
              ))}
            </ul>
            <Link to="/create" className="btn btn--white"><Plus size={18} /> {t('owners.cta')}</Link>
            <p className="owners__note">
              <Clock size={16} />
              {t('owners.note')}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export function ListSteps() {
  const { t } = useI18n()
  return (
    <section className="section section--list" id="list">
      <div className="container">
        <header className="section-head">
          <h2>{t('listSteps.title')}</h2>
          <p>{t('listSteps.sub')}</p>
        </header>
        <ol className="grid grid--4">
          {OWNER_STEPS.map((s, i) => (
            <li key={s.title} className="list-step">
              <div className="list-step__top">
                <span className="list-step__num">{i + 1}</span>
                <Icon name={s.icon} size={22} className="list-step__icon" />
              </div>
              <h3>{t(`listSteps.${i}.title`)}</h3>
              <p>{t(`listSteps.${i}.text`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
