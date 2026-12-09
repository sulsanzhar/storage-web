import { Clock, Plus, TrendingUp, Wallet } from 'lucide-react'
import warehouseImg from '../assets/warehouse.jpg'
import { OWNER_STEPS, OWNER_TYPES } from '../data'
import Icon from '../components/Icon'

export function Owners() {
  return (
    <section className="section section--owners" id="owners">
      <div className="container">
        <div className="owners">
          <div className="owners__media">
            <img src={warehouseImg} alt="Пустое складское помещение" loading="lazy" />
            <div className="income">
              <span className="income__label"><span className="income__icon"><Wallet size={14} /></span> Доход за октябрь</span>
              <strong>+ 75 000 ₸</strong>
              <span className="income__trend"><TrendingUp size={14} /> 3 активные аренды</span>
            </div>
          </div>
          <div className="owners__body">
            <span className="pill pill--white"><Wallet size={13} /> Для владельцев</span>
            <h2>Есть свободное место?</h2>
            <p className="owners__lead">Зарабатывайте на помещении, которым вы сейчас не пользуетесь.</p>
            <p className="owners__caption">Можно разместить:</p>
            <ul className="owners__types">
              {OWNER_TYPES.map((t) => (
                <li key={t.label}><Icon name={t.icon} size={15} /> {t.label}</li>
              ))}
            </ul>
            <a href="#list" className="btn btn--white"><Plus size={18} /> Разместить помещение</a>
            <p className="owners__note">
              <Clock size={16} />
              Создание объявления занимает несколько минут: добавьте фотографии, адрес, площадь, описание и стоимость аренды.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export function ListSteps() {
  return (
    <section className="section section--list" id="list">
      <div className="container">
        <header className="section-head">
          <h2>Как разместить помещение</h2>
          <p>Четыре шага — и ваше помещение начнёт приносить доход.</p>
        </header>
        <ol className="grid grid--4">
          {OWNER_STEPS.map((s, i) => (
            <li key={s.title} className="list-step">
              <div className="list-step__top">
                <span className="list-step__num">{i + 1}</span>
                <Icon name={s.icon} size={22} className="list-step__icon" />
              </div>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
