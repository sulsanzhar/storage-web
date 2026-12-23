import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { ArrowRight, Bell, Camera, Check, Download, FileText, KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { CornerOrnament } from '../components/Ornament'
import { formatPrice } from '../app/spaceFit'
import { useStore } from '../app/store'
import { hasAccessToken } from '../api/client'
import { fetchRentalById, fetchRentalReceipt, isUuid } from '../api/rentals'
import { translit } from './CheckoutPage'
import { daysBetween, daysLabel, details, downloadReceipt, fmtDate, getListing, monthsLabel } from './rentalData'
import { ContractModal, HandoverModal } from '../shield/ShieldModals'
import { getHandover } from '../shield/shieldStorage'
import '../shield/shield.css'
import place1 from '../assets/place-1.jpg'

export default function SuccessPage() {
  const { state } = useLocation()
  const { rentals, user } = useStore()
  const rentalId = state?.rentalId

  const [remoteRental, setRemoteRental] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(hasAccessToken() && isUuid(rentalId)))
  const [handover, setHandover] = useState(() => getHandover(rentalId))
  const [openHandover, setOpenHandover] = useState(false)
  const [openContract, setOpenContract] = useState(false)

  useEffect(() => {
    if (!hasAccessToken() || !isUuid(rentalId)) {
      setLoading(false)
      return
    }
    let alive = true
    fetchRentalById(rentalId)
      .then((dto) => { if (alive) setRemoteRental(dto) })
      .catch(() => { if (alive) setRemoteRental(null) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [rentalId])

  if (loading) {
    return (
      <div className="page page--center pattern-bg">
        <div className="container page__inner"><p><Loader2 size={20} className="spin" /> Загружаем квитанцию…</p></div>
      </div>
    )
  }

  const localRental = rentals.find((r) => r.id === rentalId)
  if (!remoteRental && !localRental) return <Navigate to="/profile" replace />

  const rental = remoteRental
    ? {
        id: remoteRental.id,
        listingId: remoteRental.listingId,
        start: remoteRental.startDate,
        end: remoteRental.endDate,
        months: remoteRental.months,
        paid: remoteRental.paidAmount,
        method: remoteRental.paymentMethodMask,
        receipt: remoteRental.receiptNumber || '—',
        code: remoteRental.accessCode || '0000',
      }
    : localRental

  const localListing = !remoteRental ? getListing(rental.listingId) : null
  const d = remoteRental
    ? {
        fullTitle: remoteRental.listingTitle,
        address: remoteRental.listingAddress,
        img: remoteRental.listingCoverUrl || place1,
        type: 'Помещение',
        owner: { short: remoteRental.ownerContact?.name || 'Владелец' },
      }
    : details(localListing)

  const days = daysBetween(rental.start, rental.end)
  const [first, last = ''] = user.name.split(' ')
  const email = user.email || `${translit(first).toLowerCase()}${last ? `.${translit(last[0]).toLowerCase()}` : ''}@mail.kz`

  const handleDownload = async () => {
    if (remoteRental) {
      const rec = await fetchRentalReceipt(remoteRental.id)
      const url = URL.createObjectURL(new Blob([rec.textContent], { type: 'text/plain;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `kvitanciya-${rec.receiptNumber}.txt`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      return
    }
    downloadReceipt(rental, localListing)
  }

  return (
    <div className="page page--center pattern-bg">
      <CornerOrnament className="page-corner page-corner--left" />
      <CornerOrnament className="page-corner page-corner--right" />
      <div className="container page__inner">
        <div className="success">
          <span className="success__icon"><Check size={38} strokeWidth={3} /></span>
          <h1>Оплата прошла успешно!</h1>
          <p className="success__sub">
            Бронь #{String(rental.id).slice(0, 8)} подтверждена. Владелец {d.owner.short} получил уведомление, квитанция отправлена на {email}
          </p>

          <div className="success__item">
            <img src={d.img} alt="" />
            <div>
              <strong>{d.fullTitle}</strong>
              <small>{d.address}</small>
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

          <div className="shield-banner" style={{ textAlign: 'left', marginTop: 18 }}>
            <span className="shield-banner__icon"><ShieldCheck size={18} /></span>
            <div className="shield-banner__body">
              <strong>{handover ? `Акт ${handover.actNumber} · Защита активна` : 'Сделайте фото-акт при заезде'}</strong>
              <p>
                {handover
                  ? `Опись: ${handover.items}`
                  : '1–4 фото вещей активируют защиту до 500 000 ₸.'}
              </p>
              {handover?.photos?.length > 0 && (
                <div className="shield-photos">
                  {handover.photos.map((p, i) => <img key={i} src={typeof p === 'string' ? p : p.url} alt={`Акт фото ${i + 1}`} />)}
                </div>
              )}
              <div className="shield-banner__links">
                <button type="button" onClick={() => setOpenHandover(true)}><Camera size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />{handover ? 'Изменить акт' : 'Фото-акт'}</button>
                <button type="button" onClick={() => setOpenContract(true)}><FileText size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />Договор</button>
              </div>
            </div>
          </div>

          <p className="success__remind"><Bell size={16} /> Напомним в колокольчике за 3 дня до окончания аренды</p>

          <div className="success__actions">
            <button className="btn btn--outline" onClick={handleDownload}><Download size={18} /> Скачать квитанцию</button>
            <Link to="/profile" className="btn btn--primary">Перейти в Мои аренды <ArrowRight size={18} /></Link>
          </div>
        </div>
      </div>
      <HandoverModal
        open={openHandover}
        onClose={() => setOpenHandover(false)}
        rentalId={rental.id}
        listingTitle={d.fullTitle}
        initialData={handover}
        onSaved={(rec) => setHandover(rec)}
      />
      <ContractModal
        open={openContract}
        onClose={() => setOpenContract(false)}
        data={{
          id: rental.id,
          listing: { title: d.fullTitle, address: d.address },
          owner: { name: d.owner.short },
          tenant: { fio: user.name, iin: 'подтверждён при оплате', phone: user.phone },
          start: fmtDate(rental.start),
          end: fmtDate(rental.end),
          months: rental.months,
          total: rental.paid,
        }}
      />
    </div>
  )
}
