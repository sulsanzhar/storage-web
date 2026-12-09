import { Link, Navigate, useLocation } from 'react-router-dom'
import { ArrowRight, Bell, Check, Download, KeyRound } from 'lucide-react'
import { CornerOrnament } from '../components/Ornament'
import { formatPrice } from '../app/spaceFit'
import { useStore } from '../app/store'
import { translit } from './CheckoutPage'
import { daysBetween, daysLabel, details, downloadReceipt, fmtDate, getListing, monthsLabel } from './rentalData'

export default function SuccessPage() {
  const { state } = useLocation()
  const { rentals, user } = useStore()
  const rental = rentals.find((r) => r.id === state?.rentalId)
  if (!rental) return <Navigate to="/profile" replace />

  const listing = getListing(rental.listingId)
  const d = details(listing)
  const days = daysBetween(rental.start, rental.end)
  const [first, last = ''] = user.name.split(' ')
  const email = `${translit(first).toLowerCase()}${last ? `.${translit(last[0]).toLowerCase()}` : ''}@mail.kz`

  return (
    <div className="page page--center pattern-bg">
      <CornerOrnament className="page-corner page-corner--left" />
      <CornerOrnament className="page-corner page-corner--right" />
      <div className="container page__inner">
        <div className="success">
          <span className="success__icon"><Check size={38} strokeWidth={3} /></span>
          <h1>Оплата прошла успешно!</h1>
          <p className="success__sub">
            Бронь #{rental.id} подтверждена. Владелец {d.owner.short} получил уведомление, квитанция отправлена на {email}
          </p>

          <div className="success__item">
            <img src={d.img} alt="" />
            <div>
              <strong>{d.fullTitle}</strong>
              <small>Алматы, {d.address}</small>
            </div>
          </div>

          <dl className="success__grid">
            <div><dt>Период аренды</dt><dd>{fmtDate(rental.start)} – {fmtDate(rental.end)}</dd></div>
            <div><dt>Оплачено</dt><dd>{formatPrice(rental.paid)} ₸ · {rental.method}</dd></div>
            <div><dt>Срок</dt><dd>{monthsLabel(rental.months)} ({daysLabel(days)})</dd></div>
            <div><dt>Электронная квитанция</dt><dd>№{rental.receipt}</dd></div>
          </dl>

          <div className="access">
            <div>
              <strong><KeyRound size={18} /> Код доступа к {d.type === 'Гараж' ? 'гаражу' : 'помещению'}</strong>
              <small>Активируется {fmtDate(rental.start)} в 00:00 · виден в «Мои аренды»</small>
            </div>
            <div className="access__code" aria-label={`Код ${rental.code.split('').join(' ')}`}>
              {rental.code.split('').map((c, i) => <span key={i}>{c}</span>)}
            </div>
          </div>

          <p className="success__remind"><Bell size={16} /> Напомним в колокольчике за 3 дня до окончания аренды</p>

          <div className="success__actions">
            <button className="btn btn--outline" onClick={() => downloadReceipt(rental, listing)}><Download size={18} /> Скачать квитанцию</button>
            <Link to="/profile" className="btn btn--primary">Перейти в Мои аренды <ArrowRight size={18} /></Link>
          </div>
        </div>
      </div>
    </div>
  )
}
