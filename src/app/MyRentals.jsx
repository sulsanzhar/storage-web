import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarClock, KeyRound, MapPin, RefreshCw, Sparkles } from 'lucide-react'
import { formatPrice } from './spaceFit'
import { useStore } from './store'
import { hasAccessToken } from '../api/client'
import { fetchMyRentals } from '../api/rentals'
import { daysBetween, daysLabel, details, fmtDate, getListing, rentalStatus, todayIso } from '../pages/rentalData'
import place1 from '../assets/place-1.jpg'
import { useI18n } from '../i18n'

export default function MyRentals({ onOpenAi }) {
  const { t } = useI18n()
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
    : rentals
        .filter((r) => {
          if (r.completed || r.status === 'CANCELLED') return false
          const end = r.end || r.endDate
          return end ? end >= todayIso() : true
        })
        .map((r) => {
          const isRemoteShape = Boolean(r.startDate || r.listingTitle)
          if (isRemoteShape) {
            return {
              id: r.id,
              listingId: r.listingId,
              start: r.startDate || r.start,
              end: r.endDate || r.end,
              code: r.accessCode || r.code || '—',
              title: r.listingTitle || 'Помещение для хранения',
              address: r.listingAddress || 'Алматы',
              img: r.listingCoverUrl || place1,
              price: Math.round((r.paidAmount ?? r.paid ?? 0) / Math.max(1, r.months || 1)),
              status: r.status === 'UPCOMING' ? 'upcoming' : 'active',
            }
          }
          const l = getListing(r.listingId)
          if (!l) return null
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
        .filter(Boolean)

  return (
    <section className="section section--rentals" id="rentals">
      <div className="container">
        <header className="section-head section-head--row">
          <div>
            <h2>{t('rentals.title')}</h2>
            <p>{t('rentals.sub')}</p>
          </div>
          <div className="row-gap">
            <button className="btn btn--outline" onClick={onOpenAi}><Sparkles size={17} className="text-violet" /> {t('rentals.pickMore')}</button>
            <Link to="/profile" className="btn btn--outline">{t('rentals.all')} <ArrowRight size={17} /></Link>
          </div>
        </header>

        {items.length === 0 ? (
          <p className="result__empty">{t('rentals.empty')} <Link to="/search" className="text-blue">{t('apphero.submit')}</Link></p>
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
                        {upcoming ? t('hero.fromDate', { date: fmtDate(r.start) }) : urgent ? `${daysLabel(left)}` : t('rentals.active')}
                      </span>
                    </div>
                    <p className="rental__line"><MapPin size={15} /> {r.address}</p>
                    <p className="rental__line"><CalendarClock size={15} /> {t('rentals.paidUntil', { date: fmtDate(r.end) })}</p>
                    <p className="rental__line"><KeyRound size={15} /> {t('rentals.code', { code: r.code })}</p>
                    <div className="rental__foot">
                      <p className="price"><strong>{formatPrice(r.price)} ₸</strong> / {t('common.month')}</p>
                      <button className={`btn btn--sm ${urgent ? 'btn--primary' : 'btn--outline'}`} onClick={() => navigate(`/checkout/${r.listingId}?start=${r.end}&months=1`)}>
                        <RefreshCw size={15} /> {t('rentals.extend')}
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
