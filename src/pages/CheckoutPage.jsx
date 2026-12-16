import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { fetchListingDetail } from '../api/catalog'
import { createQuote, isUuid } from '../api/rentals'
import { formatPrice } from '../app/spaceFit'
import { fmtDate, tomorrowIso } from './rentalData'

export function Logo({ l }) {
  return <span className={`pay-logo pay-logo--${l}`}>{l}</span>
}

export default function CheckoutPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const startDate = params.get('start') || tomorrowIso()
  const months = Number(params.get('months') || 1)
  const requestKey = `${id}|${startDate}|${months}`
  const [result, setResult] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    if (!isUuid(id)) return () => controller.abort()
    Promise.all([
      fetchListingDetail(id, { signal: controller.signal }),
      createQuote({ listingId: id, startDate, months }, { signal: controller.signal }),
    ]).then(([listing, quote]) => {
      if (!controller.signal.aborted) setResult({ key: requestKey, listing, quote })
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ key: requestKey, error: error.message || 'Не удалось рассчитать стоимость' })
    })
    return () => controller.abort()
  }, [id, startDate, months, requestKey])

  const current = result?.key === requestKey ? result : null
  return <div className="page pattern-bg"><main className="container page__inner">
    <Link className="back-link" to={isUuid(id) ? `/listing/${id}` : '/search'}>← Назад к объектам</Link>
    <h1>Расчёт аренды</h1>
    <section className="panel">
      {!isUuid(id) ? <p role="alert">Это демонстрационный объект. Выберите объявление из каталога.</p>
        : !current ? <p role="status">Рассчитываем стоимость…</p>
          : current.error ? <p role="alert">{current.error}</p>
            : <>
              <h2>{current.listing.title}</h2><p>{current.listing.address}</p>
              <dl className="order__lines">
                <div><dt>Цена за месяц</dt><dd>{formatPrice(current.quote.priceMonthly)} ₸</dd></div>
                <div><dt>Период</dt><dd>{fmtDate(current.quote.startDate)} — {fmtDate(current.quote.endDate)}</dd></div>
                <div><dt>Скидка</dt><dd>{formatPrice(current.quote.discountAmount)} ₸</dd></div>
                <div><dt>Итого</dt><dd>{formatPrice(current.quote.totalAmount)} ₸</dd></div>
              </dl>
            </>}
      <p role="status">Бронирование с оплатой пока недоступно: платёжный провайдер ещё не подключён. Расчёт не резервирует помещение и не списывает деньги.</p>
      <button className="btn btn--primary" disabled>Оплата недоступна</button>
    </section>
  </main></div>
}
