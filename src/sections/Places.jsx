import { ArrowRight, Heart, MapPin, Scan, Search, Star, User } from 'lucide-react'
import { PLACES, TENANT_STEPS } from '../data'
import Icon from '../components/Icon'

export function PlaceCard({ place, liked, onLike }) {
  return (
    <article className="place">
      <div className="place__media">
        <img src={place.img} alt={place.title} loading="lazy" />
        <span className="tag"><Icon name={place.typeIcon} size={13} /> {place.type}</span>
        <button
          className={`like ${liked ? 'is-liked' : ''}`}
          aria-label={liked ? 'Убрать из избранного' : 'Добавить в избранное'}
          aria-pressed={liked}
          onClick={() => onLike(place.id)}
        >
          <Heart size={18} />
        </button>
      </div>
      <div className="place__body">
        <h3>{place.title}</h3>
        <p className="place__addr"><MapPin size={15} /> {place.address}</p>
        <div className="place__tags">
          <span className="chip chip--blue"><Scan size={12} /> {place.size}</span>
          <span className="chip"><Icon name={place.typeIcon} size={12} /> {place.type}</span>
        </div>
        <div className="place__foot">
          <p className="price"><strong>{place.price} ₸</strong> / месяц</p>
          <p className="rating"><Star size={15} /> <strong>{place.rating}</strong> · {place.reviews}</p>
        </div>
      </div>
    </article>
  )
}

export function Popular({ liked, onLike }) {
  return (
    <section className="section pattern-bg" id="popular">
      <div className="container">
        <header className="section-head section-head--row">
          <div>
            <h2>Популярные места для хранения</h2>
            <p>Помещения с лучшим рейтингом и отзывами арендаторов в Алматы.</p>
          </div>
          <a href="#map" className="btn btn--outline">Смотреть все помещения <ArrowRight size={17} /></a>
        </header>
        <div className="grid grid--3">
          {PLACES.map((p) => (
            <PlaceCard key={p.id} place={p} liked={liked.includes(p.id)} onLike={onLike} />
          ))}
        </div>
      </div>
    </section>
  )
}

export function HowItWorks() {
  return (
    <section className="section section--how" id="how">
      <div className="container">
        <header className="section-head section-head--center">
          <span className="pill pill--blue"><User size={13} /> Для арендатора</span>
          <h2>Как работает Storage Spaces</h2>
          <p>Четыре простых шага — от поиска до доступа к месту хранения.</p>
        </header>
        <ol className="steps">
          {TENANT_STEPS.map((s, i) => (
            <li key={s.title} className="step">
              <div className="step__num"><span>{i + 1}</span><i /></div>
              <span className="step__label"><Icon name={s.icon} size={16} /> Шаг {i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
        <div className="center">
          <a href="#top" className="btn btn--primary"><Search size={18} /> Найти помещение</a>
        </div>
      </div>
    </section>
  )
}
