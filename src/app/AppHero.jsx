import { useState } from 'react'
import { ArrowRight, Clock, MapPin, Scan, Search, Sparkles } from 'lucide-react'
import Dropdown from '../components/Dropdown'
import Icon from '../components/Icon'
import heroBg from '../assets/hero-bg.jpg'
import { DEMO_QUERY, SEARCH_OPTIONS } from './appData'

export default function AppHero({ onOpenAi, onSearch }) {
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
            <Sparkles size={15} /> Новинка: AI Space Fit Agent подберёт площадь за 10 секунд
          </button>
          <h1>Место для всего,<br />что имеет значение</h1>
          <p className="app-hero__lead">
            Гаражи, кладовые, боксы и контейнеры рядом с домом. Аренда напрямую у владельцев по всему
            Казахстану — без посредников и переплат.
          </p>
        </div>

        <aside className="ai-glass">
          <div className="ai-glass__head">
            <span className="ai-glass__icon"><Sparkles size={22} /></span>
            <span>
              <strong>Не знаете, сколько места нужно?</strong>
              <small>Опишите вещи — AI посчитает</small>
            </span>
          </div>
          <div className="ai-glass__msg">
            <small>Вы</small>
            <p>{DEMO_QUERY}</p>
          </div>
          <div className="ai-glass__msg ai-glass__msg--ai">
            <small>AI Space Fit</small>
            <p>Рекомендуемая площадь: 6–8 м² (объём ~15 м³). Нашёл 8 мест рядом с вами.</p>
          </div>
          <button className="btn btn--white btn--block" onClick={() => onOpenAi(DEMO_QUERY)}>
            Подобрать место с AI <ArrowRight size={17} />
          </button>
        </aside>

        <form className="app-search" onSubmit={submit}>
          <Dropdown inline icon={<Icon name="garage" size={21} />} label="Тип помещения" value={type} options={SEARCH_OPTIONS.type} onChange={setType} />
          <Dropdown inline icon={<MapPin size={21} />} label="Город / район" value={place} options={SEARCH_OPTIONS.place} onChange={setPlace} />
          <Dropdown inline icon={<Scan size={21} />} label="Площадь" value={area} options={SEARCH_OPTIONS.area} onChange={setArea} />
          <Dropdown inline icon={<Clock size={21} />} label="Срок аренды" value={term} options={SEARCH_OPTIONS.term} onChange={setTerm} />
          <button type="submit" className="btn btn--primary app-search__submit">
            <Search size={19} /> Найти хранилище
          </button>
        </form>

        <dl className="app-stats">
          <div><dt>1 240+</dt><dd>объектов в 12 городах</dd></div>
          <div><dt>от 15 000 ₸</dt><dd>в месяц за бокс</dd></div>
          <div><dt>4.9 ★</dt><dd>средний рейтинг владельцев</dd></div>
          <div><dt>24/7</dt><dd>доступ к большинству мест</dd></div>
        </dl>
      </div>
    </section>
  )
}
