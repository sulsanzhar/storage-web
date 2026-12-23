import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, CreditCard, FlaskConical, IdCard, Loader2, Lock, Phone, QrCode, User } from 'lucide-react'
import Icon from '../components/Icon'
import { CornerOrnament } from '../components/Ornament'
import { useToast } from '../components/Toast'
import { formatPrice } from '../app/spaceFit'
import { useStore } from '../app/store'
import { fetchListingDetail } from '../api/catalog'
import { CODE_TO_ICON, CODE_TO_TAG } from '../search/mappers'
import { hasAccessToken } from '../api/client'
import { createBooking, createQuote, isUuid, processPayment } from '../api/rentals'
import { addMonths, details, fmtDate, getListing, monthsLabel, quote, TERMS, tomorrowIso } from './rentalData'
import PaymentModal from './PaymentModal'
import { ContractModal, RulesModal } from '../shield/ShieldModals'
import '../shield/shield.css'
import { cardOutcome, newOrderId, TEST_CARDS } from './paymentDemo'
import place1 from '../assets/place-1.jpg'

const METHODS = [
  { id: 'kaspi', title: 'Kaspi.kz', hint: 'Kaspi QR или перевод с Kaspi Gold', logos: ['K'] },
  { id: 'halyk', title: 'Halyk Bank', hint: 'Homebank или Halyk QR', logos: ['H'] },
  { id: 'card', title: 'Банковская карта', hint: 'Visa, Mastercard любого банка РК', logos: ['V', 'M'] },
  { id: 'red', title: 'Kaspi Red', hint: 'Рассрочка 0-0-3 без переплат', logos: ['K'] },
]

const METHOD_MAP = {
  card: 'CARD_3DS',
  kaspi: 'KASPI_QR',
  halyk: 'HALYK_QR',
  red: 'KASPI_RED',
}

export function Logo({ l }) {
  return <span className={`pay-logo pay-logo--${l}`}>{l}</span>
}

export function Steps({ current }) {
  const steps = ['Выбор объекта', 'Данные и оплата', 'Готово']
  return (
    <ol className="steps-bar">
      {steps.map((s, i) => {
        const n = i + 1
        const state = n < current ? 'done' : n === current ? 'current' : 'todo'
        return (
          <li key={s} className={`steps-bar__item is-${state}`}>
            <span className="steps-bar__dot">{state === 'done' ? <Check size={15} strokeWidth={3} /> : n}</span>
            {s}
          </li>
        )
      })}
    </ol>
  )
}

const digits = (v) => v.replace(/\D/g, '')

function cardBrand(num) {
  const d = digits(num)
  if (d.startsWith('440043')) return { name: 'Kaspi Gold', logo: 'K', short: 'Visa' }
  if (d.startsWith('4')) return { name: 'Visa', logo: 'V', short: 'Visa' }
  if (/^(5[1-5]|2[2-7])/.test(d)) return { name: 'Mastercard', logo: 'M', short: 'Mastercard' }
  return null
}

function formatCard(v) {
  return digits(v).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ')
}

function formatExp(v) {
  const d = digits(v).slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d
}

function formatIin(v) {
  const d = digits(v).slice(0, 12)
  return [d.slice(0, 6), d.slice(6, 9), d.slice(9)].filter(Boolean).join(' ')
}

export function translit(name) {
  const map = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya', ә: 'a', ғ: 'g', қ: 'k', ң: 'n', ө: 'o', ұ: 'u', ү: 'u', һ: 'h', і: 'i' }
  return name.toLowerCase().split('').map((c) => map[c] ?? c).join('').toUpperCase()
}

function validExp(v) {
  const d = digits(v)
  if (d.length !== 4) return false
  const m = Number(d.slice(0, 2))
  const y = 2000 + Number(d.slice(2))
  const now = new Date()
  return m >= 1 && m <= 12 && (y > now.getFullYear() || (y === now.getFullYear() && m >= now.getMonth() + 1))
}

function normalizeRemoteListing(dto) {
  const ownerName = dto.owner ? `${dto.owner.firstName} ${dto.owner.lastNameInitial || ''}`.trim() : 'Владелец'
  return {
    id: dto.id,
    fullTitle: dto.title,
    title: dto.title,
    address: dto.address,
    price: dto.price ?? dto.priceMonthly ?? 0,
    img: dto.coverUrl || dto.photoUrls?.[0] || place1,
    icon: CODE_TO_ICON[dto.type] || 'box',
    tag: CODE_TO_TAG[dto.type] || dto.type || 'Хранилище',
    minTermMonths: dto.minTermMonths || 1,
    instantBooking: Boolean(dto.instantBooking),
    owner: { short: ownerName, name: ownerName },
  }
}

export default function CheckoutPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { user, addRental } = useStore()

  const [remoteListing, setRemoteListing] = useState(null)
  const [loadingListing, setLoadingListing] = useState(() => isUuid(id))
  const [serverQuote, setServerQuote] = useState(null)
  const [bookingId, setBookingId] = useState(null)

  const demoListing = !isUuid(id) ? getListing(id) : null
  const start = params.get('start') >= tomorrowIso() ? params.get('start') : tomorrowIso()
  const months = TERMS.some((t) => t.months === Number(params.get('months'))) ? Number(params.get('months')) : 3

  useEffect(() => {
    if (!isUuid(id)) {
      setLoadingListing(false)
      return
    }
    let alive = true
    setLoadingListing(true)
    fetchListingDetail(id)
      .then((dto) => {
        if (alive) setRemoteListing(normalizeRemoteListing(dto))
      })
      .catch(() => {
        if (alive) setRemoteListing(null)
      })
      .finally(() => {
        if (alive) setLoadingListing(false)
      })
    return () => { alive = false }
  }, [id])

  useEffect(() => {
    if (!isUuid(id)) return
    let alive = true
    createQuote({ listingId: id, startDate: start, months })
      .then((q) => {
        if (alive) setServerQuote(q)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [id, start, months])

  const [first, last] = user.name.split(' ')
  const [form, setForm] = useState({
    fio: last ? `${last} ${first}` : first,
    iin: '',
    phone: user.phone,
    method: 'card',
    card: '',
    exp: '',
    cvv: '',
    holder: last ? translit(`${first} ${last}`) : translit(first),
    save: true,
    auto: true,
    agree: true,
  })
  const [errors, setErrors] = useState({})
  const [paying, setPaying] = useState(false)
  const [payment, setPayment] = useState(null)
  const [openContract, setOpenContract] = useState(false)
  const [openRules, setOpenRules] = useState(false)
  const methodsRef = useRef(null)

  if (loadingListing) {
    return (
      <div className="page page--center pattern-bg">
        <div className="container page__inner"><p><Loader2 size={20} className="spin" /> Загружаем объект…</p></div>
      </div>
    )
  }

  const d = remoteListing || (demoListing ? details(demoListing) : null)
  if (!d) return <Navigate to="/search" replace />

  const q = serverQuote
    ? {
        base: serverQuote.baseAmount,
        rate: serverQuote.discountRate,
        discount: serverQuote.discountAmount,
        fee: serverQuote.fee,
        total: serverQuote.totalAmount,
      }
    : quote(d.price, months)
  const end = serverQuote?.endDate || addMonths(start, months)
  const brand = cardBrand(form.card)
  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }))
    setErrors((e) => {
      const next = { ...e }
      Object.keys(patch).forEach((k) => delete next[k])
      return next
    })
  }

  const validate = () => {
    const e = {}
    if (form.fio.trim().split(/\s+/).length < 2) e.fio = 'Укажите фамилию и имя'
    if (digits(form.iin).length !== 12) e.iin = 'ИИН — ровно 12 цифр'
    if (digits(form.phone).length < 11) e.phone = 'Введите номер полностью'
    if (form.method === 'card') {
      if (digits(form.card).length !== 16) e.card = 'Номер карты — 16 цифр'
      if (!validExp(form.exp)) e.exp = 'Проверьте срок'
      if (digits(form.cvv).length !== 3) e.cvv = '3 цифры'
      if (!form.holder.trim()) e.holder = 'Как на карте'
    }
    if (!form.agree) e.agree = 'Нужно согласие с договором'
    setErrors(e)
    return !Object.keys(e).length
  }

  const complete = async (overrideBookingId) => {
    const activeBookingId = overrideBookingId || bookingId
    const methodMask = form.method === 'card'
      ? `${brand?.short || 'Карта'} •• ${digits(form.card).slice(-4)}`
      : METHODS.find((m) => m.id === form.method).title

    if (hasAccessToken() && isUuid(id) && activeBookingId) {
      try {
        const res = await processPayment({
          bookingId: activeBookingId,
          method: METHOD_MAP[form.method] || 'CARD_3DS',
          action: 'confirm',
          idempotencyKey: `pay_${activeBookingId}_${form.method}`,
          cardMask: form.method === 'card' ? methodMask : undefined,
          testToken: form.method === 'card' ? `tok_${cardOutcome(digits(form.card))}` : undefined,
          outcome: form.method === 'card' ? cardOutcome(digits(form.card)) : 'success',
        })
        navigate(`/checkout/${d.id}/success`, { replace: true, state: { rentalId: res.rentalId } })
        return
      } catch (err) {
        toast(err?.message || 'Ошибка подтверждения оплаты')
        setPaying(false)
        setPayment(null)
        return
      }
    }

    const rental = addRental({ listingId: d.id, start, end, paid: q.total, method: methodMask, months })
    navigate(`/checkout/${d.id}/success`, { replace: true, state: { rentalId: rental.id } })
  }

  const pay = async (e) => {
    e.preventDefault()
    if (!validate()) return

    let createdBookingId = bookingId
    if (hasAccessToken() && isUuid(id) && !createdBookingId) {
      setPaying(true)
      try {
        const booking = await createBooking({
          listingId: id,
          startDate: start,
          months,
          agreeToContract: form.agree,
          savePaymentMethod: form.save,
          autoRenew: form.auto,
          tenantFullName: form.fio,
          tenantIin: digits(form.iin),
          tenantPhone: form.phone,
        })
        createdBookingId = booking.id
        setBookingId(booking.id)
        if (booking.status === 'PENDING') {
          setPaying(false)
          toast('Заявка отправлена владельцу. После одобрения откроется оплата.')
          navigate('/profile?tab=rentals', { replace: true })
          return
        }
      } catch (err) {
        setPaying(false)
        toast(err?.message || 'Не удалось создать бронь')
        return
      }
    }

    if (form.method === 'red') {
      setPaying(true)
      setTimeout(() => complete(createdBookingId), 1300)
      return
    }
    setPaying(false)
    setPayment({
      method: form.method,
      amount: q.total,
      orderId: newOrderId(),
      phone: form.phone,
      card: { brand: brand?.name || 'Карта', last4: digits(form.card).slice(-4) },
      outcome: cardOutcome(digits(form.card)),
    })
  }

  const otherMethod = () => {
    setPayment(null)
    set({ method: 'kaspi' })
    methodsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="page pattern-bg">
      <CornerOrnament className="page-corner page-corner--left" />
      <CornerOrnament className="page-corner page-corner--right" />
      <form className="container page__inner" onSubmit={pay} noValidate>
        <Link to={`/listing/${d.id}`} className="back-link"><ArrowLeft size={16} /> Назад к объекту</Link>
        <div className="checkout-head">
          <h1>Оформление аренды</h1>
          <Steps current={2} />
        </div>

        <div className="checkout">
          <div className="checkout__main">
            <section className="panel">
              <div className="panel__title">
                <h2>Данные арендатора</h2>
                <span className="soft-pill"><User size={13} /> Из профиля</span>
              </div>
              <div className="form-grid form-grid--3">
                <label className="ffield">
                  <span className="ffield__label">ФИО <i>*</i></span>
                  <span className={`input ${errors.fio ? 'is-error' : ''}`}><User size={18} /><input value={form.fio} onChange={(e) => set({ fio: e.target.value })} autoComplete="name" /></span>
                  {errors.fio && <small className="ffield__error">{errors.fio}</small>}
                </label>
                <label className="ffield">
                  <span className="ffield__label">ИИН <i>*</i></span>
                  <span className={`input ${errors.iin ? 'is-error' : ''}`}><IdCard size={18} /><input value={form.iin} onChange={(e) => set({ iin: formatIin(e.target.value) })} inputMode="numeric" placeholder="000000 000 000" /></span>
                  {errors.iin ? <small className="ffield__error">{errors.iin}</small> : <small className="ffield__hint">12 цифр — нужен для договора аренды</small>}
                </label>
                <label className="ffield">
                  <span className="ffield__label">Телефон <i>*</i></span>
                  <span className={`input ${errors.phone ? 'is-error' : ''}`}>
                    <Phone size={18} /><input value={form.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" autoComplete="tel" />
                    {form.phone === user.phone && <span className="sms-ok">SMS <Check size={12} strokeWidth={3} /></span>}
                  </span>
                  {errors.phone && <small className="ffield__error">{errors.phone}</small>}
                </label>
              </div>
            </section>

            <section className="panel" ref={methodsRef}>
              <div className="panel__title">
                <h2>Способ оплаты</h2>
                <span className="secure"><Lock size={15} /> Защищено 3-D Secure</span>
              </div>
              <div className="methods" role="radiogroup" aria-label="Способ оплаты">
                {METHODS.map((m) => (
                  <label key={m.id} className={`method ${form.method === m.id ? 'is-on' : ''}`}>
                    <input type="radio" name="method" checked={form.method === m.id} onChange={() => set({ method: m.id })} />
                    <span className="method__logos">{m.logos.map((l) => <Logo key={l} l={l} />)}</span>
                    <span className="method__radio" aria-hidden="true" />
                    <strong>{m.title}</strong>
                    <small>{m.hint}</small>
                  </label>
                ))}
              </div>

              {form.method === 'card' ? (
                <div className="card-form">
                  <div className="form-grid form-grid--card">
                    <label className="ffield">
                      <span className="ffield__label">Номер карты</span>
                      <span className={`input input--strong ${errors.card ? 'is-error' : ''}`}>
                        <CreditCard size={18} />
                        <input value={form.card} onChange={(e) => set({ card: formatCard(e.target.value) })} inputMode="numeric" placeholder="0000 0000 0000 0000" autoComplete="cc-number" />
                        {brand && <span className="brand"><Logo l={brand.logo} /> {brand.name}</span>}
                      </span>
                      {errors.card && <small className="ffield__error">{errors.card}</small>}
                    </label>
                    <label className="ffield">
                      <span className="ffield__label">Срок действия</span>
                      <span className={`input ${errors.exp ? 'is-error' : ''}`}><input value={form.exp} onChange={(e) => set({ exp: formatExp(e.target.value) })} inputMode="numeric" placeholder="ММ / ГГ" autoComplete="cc-exp" /></span>
                      {errors.exp && <small className="ffield__error">{errors.exp}</small>}
                    </label>
                    <label className="ffield">
                      <span className="ffield__label">CVV / CVC</span>
                      <span className={`input ${errors.cvv ? 'is-error' : ''}`}><Lock size={18} /><input type="password" value={form.cvv} onChange={(e) => set({ cvv: digits(e.target.value).slice(0, 3) })} inputMode="numeric" placeholder="•••" autoComplete="cc-csc" /></span>
                      {errors.cvv && <small className="ffield__error">{errors.cvv}</small>}
                    </label>
                  </div>
                  <div className="form-grid form-grid--holder">
                    <label className="ffield">
                      <span className="ffield__label">Имя на карте</span>
                      <span className={`input input--center ${errors.holder ? 'is-error' : ''}`}><input value={form.holder} onChange={(e) => set({ holder: e.target.value.toUpperCase() })} autoComplete="cc-name" /></span>
                      {errors.holder && <small className="ffield__error">{errors.holder}</small>}
                    </label>
                    <div className="checks">
                      <label className="check"><input type="checkbox" checked={form.save} onChange={(e) => set({ save: e.target.checked })} /><span className="box">{form.save && <Check size={12} strokeWidth={3} />}</span> Сохранить карту для продления</label>
                      <label className="check"><input type="checkbox" checked={form.auto} onChange={(e) => set({ auto: e.target.checked })} /><span className="box">{form.auto && <Check size={12} strokeWidth={3} />}</span> Автопродление аренды каждый месяц</label>
                    </div>
                  </div>
                  <div className="test-cards">
                    <FlaskConical size={18} />
                    <div>
                      <b>Тестовые карты.</b> Любая корректная карта проходит успешно, а эти покажут ошибку:
                      <ul>
                        {TEST_CARDS.map((c) => (
                          <li key={c.number}>
                            <button type="button" onClick={() => set({ card: c.number })}>{c.number}</button> — {c.label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pay-note">
                  <QrCode size={22} />
                  {form.method === 'red'
                    ? <p><b>3 платежа по {formatPrice(Math.ceil(q.total / 3))} ₸</b> без переплат. После нажатия «Оплатить» подтвердите рассрочку в приложении Kaspi.kz.</p>
                    : <p>После нажатия «Оплатить» откроется {form.method === 'kaspi' ? 'Kaspi QR — подтвердите платёж в приложении Kaspi.kz' : 'Halyk QR — подтвердите платёж в Homebank'}.</p>}
                </div>
              )}
            </section>

            <label className={`check check--agree ${errors.agree ? 'is-error' : ''}`}>
              <input type="checkbox" checked={form.agree} onChange={(e) => set({ agree: e.target.checked })} />
              <span className="box">{form.agree && <Check size={12} strokeWidth={3} />}</span>
              <span>
                Я принимаю{' '}
                <button type="button" className="link-btn" style={{ display: 'inline', padding: 0, textDecoration: 'underline' }} onClick={(e) => { e.preventDefault(); setOpenContract(true) }}>договор хранения</button>{' '}
                и{' '}
                <button type="button" className="link-btn" style={{ display: 'inline', padding: 0, textDecoration: 'underline' }} onClick={(e) => { e.preventDefault(); setOpenRules(true) }}>защиту Storage Shield</button>
              </span>
            </label>
            {errors.agree && <small className="ffield__error" style={{ display: 'block', marginTop: 6 }}>{errors.agree}</small>}

            <div className="shield-banner">
              <span className="shield-banner__icon"><Lock size={17} /></span>
              <div className="shield-banner__body">
                <strong>Storage Shield · до 500 000 ₸</strong>
                <p>Оплата в эскроу до заезда · фото-акт в приложении</p>
                <div className="shield-banner__links">
                  <button type="button" onClick={() => setOpenContract(true)}>Договор</button>
                  <button type="button" onClick={() => setOpenRules(true)}>Условия</button>
                </div>
              </div>
            </div>
          </div>

          <aside className="order">
            <h2>Ваш заказ</h2>
            <div className="order__item">
              <img src={d.img} alt="" />
              <div>
                <span className="soft-pill soft-pill--blue"><Icon name={d.icon} size={13} /> {d.tag}</span>
                <strong>{d.fullTitle}</strong>
                <small>{d.address} · {d.owner.short}</small>
              </div>
            </div>
            <dl className="order__lines">
              <div><dt>Период</dt><dd>{fmtDate(start)} – {fmtDate(end)}</dd></div>
              <div><dt>Срок</dt><dd>{monthsLabel(months)}</dd></div>
              <div><dt>{formatPrice(d.price)} ₸ × {months}</dt><dd>{formatPrice(q.base)} ₸</dd></div>
              {q.discount > 0 && <div><dt>Скидка {Math.round(q.rate * 100)}%</dt><dd className="text-green">−{formatPrice(q.discount)} ₸</dd></div>}
              <div><dt>Сервисный сбор</dt><dd>0 ₸</dd></div>
            </dl>
            <div className="order__total"><span>К оплате</span><strong>{formatPrice(q.total)} ₸</strong></div>
            {Object.keys(errors).length > 0 && <p className="order__error" role="alert">Проверьте отмеченные поля</p>}
            <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={paying || !!payment}>
              {paying || payment ? <><Loader2 size={18} className="spin" /> Проводим оплату…</> : <><Lock size={18} /> Оплатить {formatPrice(q.total)} ₸</>}
            </button>
            <p className="order__note">{['K', 'H', 'V', 'M'].map((l) => <Logo key={l} l={l} />)} Данные карты не хранятся на платформе</p>
          </aside>
        </div>
      </form>
      {payment && <PaymentModal payment={payment} onSuccess={() => complete(bookingId)} onClose={() => setPayment(null)} onOtherMethod={otherMethod} />}
      <ContractModal
        open={openContract}
        onClose={() => setOpenContract(false)}
        data={{
          id: bookingId || d.id,
          listing: { title: d.fullTitle, address: d.address },
          owner: { name: d.owner?.name },
          tenant: { fio: form.fio, iin: form.iin, phone: form.phone },
          start: fmtDate(start),
          end: fmtDate(end),
          months,
          total: q.total,
        }}
      />
      <RulesModal open={openRules} onClose={() => setOpenRules(false)} />
    </div>
  )
}
