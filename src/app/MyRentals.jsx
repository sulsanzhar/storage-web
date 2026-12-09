import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarClock, KeyRound, MapPin, RefreshCw, Sparkles } from 'lucide-react'
import { formatPrice } from './spaceFit'
import { useStore } from './store'
import { daysBetween, daysLabel, details, fmtDate, getListing, rentalStatus, todayIso } from '../pages/rentalData'

export default function MyRentals({ onOpenAi }) {
  const { rentals } = useStore()
  const navigate = useNavigate()
  const current = rentals.filter((r) => rentalStatus(r) !== 'done')

  return (
    <section className="section section--rentals" id="rentals">
      <div className="container">
        <header className="section-head section-head--row">
          <div>
            <h2>Мои аренды</h2>
            <p>Активные места хранения, сроки и доступ — всё в одном месте.</p>
          </div>
          <div className="row-gap">
            <button className="btn btn--outline" onClick={onOpenAi}><Sparkles size={17} className="text-violet" /> Подобрать ещё место</button>
            <Link to="/profile" className="btn btn--outline">Все аренды <ArrowRight size={17} /></Link>
          </div>
        </header>

        {current.length === 0 ? (
          <p className="result__empty">Активных аренд нет. <Link to="/search" className="text-blue">Найти хранилище</Link></p>
        ) : (
          <div className="rentals">
            {current.map((r) => {
              const l = getListing(r.listingId)
              const d = details(l)
              const left = Math.max(0, daysBetween(todayIso(), r.end))
              const upcoming = rentalStatus(r) === 'upcoming'
              const urgent = !upcoming && left <= 7
              return (
                <article key={r.id} className="rental">
                  <img src={d.img} alt={d.title} loading="lazy" />
                  <div className="rental__body">
                    <div className="rental__top">
                      <h3>{d.title}</h3>
                      <span className={`status ${urgent ? 'status--warn' : 'status--ok'}`}>
                        {upcoming ? `С ${fmtDate(r.start)}` : urgent ? `Истекает через ${daysLabel(left)}` : 'Активна'}
                      </span>
                    </div>
                    <p className="rental__line"><MapPin size={15} /> {d.address} · {d.district}</p>
                    <p className="rental__line"><CalendarClock size={15} /> Оплачено до {fmtDate(r.end)}</p>
                    <p className="rental__line"><KeyRound size={15} /> Код доступа: {r.code}</p>
                    <div className="rental__foot">
                      <p className="price"><strong>{formatPrice(l.price)} ₸</strong> / месяц</p>
                      <button className={`btn btn--sm ${urgent ? 'btn--primary' : 'btn--outline'}`} onClick={() => navigate(`/checkout/${l.id}?start=${r.end}&months=1`)}>
                        <RefreshCw size={15} /> Продлить
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
