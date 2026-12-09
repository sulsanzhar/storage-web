import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarClock, KeyRound, MapPin, RefreshCw, Sparkles } from 'lucide-react'
import { formatPrice } from './spaceFit'
import { useStore } from './store'
import { hasAccessToken } from '../api/client'
import { fetchMyRentals } from '../api/rentals'
import { daysBetween, daysLabel, details, fmtDate, getListing, rentalStatus, todayIso } from '../pages/rentalData'
import place1 from '../assets/place-1.jpg'

export default function MyRentals({ onOpenAi }) {
  const { rentals } = useStore()
  const navigate = useNavigate()
  const [remoteRentals, setRemoteRentals] = useState(null)

  useEffect(() => {
    if (!hasAccessToken()) return
    let alive = true
    fetchMyRentals()
      .then((items) => { if (alive) setRemoteRentals(items) })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  const items = remoteRentals
    ? remoteRentals.filter((r) => !r.completed && r.status !== 'CANCELLED').map((r) => ({
        id: r.id,
        listingId: r.listingId,
        start: r.startDate,
        end: r.endDate,
        code: r.accessCode,
        title: r.listingTitle,
        address: r.listingAddress,
        img: r.listingCoverUrl || place1,
        price: Math.round(r.paidAmount / Math.max(1, r.months)),
        status: r.status === 'UPCOMING' ? 'upcoming' : 'active',
      }))
    : rentals.filter((r) => rentalStatus(r) !== 'done').map((r) => {
        const l = getListing(r.listingId)
        const d = details(l)
        return {
          ...r,
          title: d.title,
          address: `${d.address} · ${d.district}`,
          img: d.img,
          price: l.price,
          status: rentalStatus(r),
        }
      })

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

        {items.length === 0 ? (
          <p className="result__empty">Активных аренд нет. <Link to="/search" className="text-blue">Найти хранилище</Link></p>
        ) : (
          <div className="rentals">
            {items.map((r) => {
              const left = Math.max(0, daysBetween(todayIso(), r.end))
              const upcoming = r.status === 'upcoming'
              const urgent = !upcoming && left <= 7
              return (
                <article key={r.id} className="rental">
                  <img src={r.img} alt={r.title} loading="lazy" />
                  <div className="rental__body">
                    <div className="rental__top">
                      <h3>{r.title}</h3>
                      <span className={`status ${urgent ? 'status--warn' : 'status--ok'}`}>
                        {upcoming ? `С ${fmtDate(r.start)}` : urgent ? `Истекает через ${daysLabel(left)}` : 'Активна'}
                      </span>
                    </div>
                    <p className="rental__line"><MapPin size={15} /> {r.address}</p>
                    <p className="rental__line"><CalendarClock size={15} /> Оплачено до {fmtDate(r.end)}</p>
                    <p className="rental__line"><KeyRound size={15} /> Код доступа: {r.code}</p>
                    <div className="rental__foot">
                      <p className="price"><strong>{formatPrice(r.price)} ₸</strong> / месяц</p>
                      <button className={`btn btn--sm ${urgent ? 'btn--primary' : 'btn--outline'}`} onClick={() => navigate(`/checkout/${r.listingId}?start=${r.end}&months=1`)}>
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
