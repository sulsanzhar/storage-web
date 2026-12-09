import { ArrowRight, Scan } from 'lucide-react'
import { CATEGORIES, FEATURES, SITUATIONS } from '../data'
import Icon from '../components/Icon'

export function Features() {
  return (
    <section className="section section--tight">
      <div className="container grid grid--4">
        {FEATURES.map((f) => (
          <article key={f.title} className="feature">
            <span className={`icon-box tone-${f.tone}`}><Icon name={f.icon} size={20} /></span>
            <h3>{f.title}</h3>
            <p>{f.text}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

export function Situations() {
  return (
    <section className="section section--situations">
      <div className="container">
        <header className="section-head">
          <h2>Для каких ситуаций подходит Storage Spaces</h2>
          <p>Популярные причины, по которым арендуют место для хранения.</p>
        </header>
        <div className="grid grid--5">
          {SITUATIONS.map((s) => (
            <article key={s.title} className="situation">
              <span className={`icon-box tone-${s.tone}`}><Icon name={s.icon} size={20} /></span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <span className={`situation__need tone-text-${s.tone}`}>
                <Scan size={13} /> {s.need}
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Categories({ active, onSelect }) {
  return (
    <section className="section pattern-bg" id="categories">
      <div className="container">
        <header className="section-head section-head--narrow">
          <h2>Что вы хотите арендовать?</h2>
          <p>Выберите тип помещения — покажем подходящие предложения на странице поиска.</p>
        </header>
        <div className="grid grid--6">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={`category ${active === c.id ? 'is-active' : ''}`}
              aria-pressed={active === c.id}
              onClick={() => onSelect(c.id)}
            >
              <span className="icon-box icon-box--lg"><Icon name={c.icon} size={22} /></span>
              <strong>{c.title}</strong>
              <small>{c.count}</small>
              <span className="link-arrow">Смотреть <ArrowRight size={15} /></span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
