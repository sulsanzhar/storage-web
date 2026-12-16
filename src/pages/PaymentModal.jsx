import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Check, Loader2, Lock, RefreshCw, Smartphone, X } from 'lucide-react'
import Modal from '../components/Modal'
import { formatPrice } from '../app/spaceFit'
import { FAILURES, OTP_ATTEMPTS, OTP_RESEND_SECONDS, QR_BANKS, QR_SECONDS, maskPhone, newOtp, qrPath, secureBrand } from './paymentDemo'

const Logo = ({ l }) => <span className={`pay-logo pay-logo--${l}`}>{l}</span>
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function later(fn, ms) {
  const timer = setTimeout(fn, ms)
  return () => clearTimeout(timer)
}

function Status({ icon, tone, title, text }) {
  return (
    <div className="paysim__status">
      <span className={`paysim__icon paysim__icon--${tone}`}>{icon}</span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
    </div>
  )
}

function QrStage({ bank, amount, orderId, onPaid }) {
  const [stage, setStage] = useState('qr')
  const [left, setLeft] = useState(QR_SECONDS)
  const [seed, setSeed] = useState(orderId)

  useEffect(() => {
    if (stage !== 'qr') return undefined
    const tick = setInterval(() => setLeft((s) => {
      if (s <= 1) {
        setStage('expired')
        return 0
      }
      return s - 1
    }), 1000)
    return () => clearInterval(tick)
  }, [stage])

  useEffect(() => {
    if (stage !== 'qr') return
    return later(() => setStage((s) => (s === 'qr' ? 'waiting' : s)), 5000)
  }, [stage, seed])

  useEffect(() => {
    if (stage === 'waiting') return later(() => setStage('paid'), 2600)
    if (stage === 'paid') return later(onPaid, 1300)
  }, [stage, onPaid])

  if (stage === 'waiting') {
    return <Status tone="blue" icon={<Smartphone size={30} />} title={`Ожидаем подтверждение в ${bank.app}…`} text="QR-код отсканирован. Подтвердите платёж в приложении банка." />
  }
  if (stage === 'paid') {
    return <Status tone="green" icon={<Check size={30} strokeWidth={3} />} title="Оплачено" text={`${formatPrice(amount)} ₸ · ${bank.title}`} />
  }
  return (
    <div className="paysim__qr">
      <div className={`paysim__code ${stage === 'expired' ? 'is-expired' : ''}`}>
        <svg viewBox="-2 -2 33 33" role="img" aria-label="QR-код для оплаты">
          <rect x="-2" y="-2" width="33" height="33" fill="#fff" />
          <path d={qrPath(seed)} fill="#0b1220" />
        </svg>
        <span className="paysim__code-logo"><Logo l={bank.logo} /></span>
        {stage === 'expired' && (
          <button type="button" className="btn btn--primary btn--sm paysim__renew" onClick={() => { setSeed((s) => s + 1); setLeft(QR_SECONDS); setStage('qr') }}>
            <RefreshCw size={16} /> Новый QR-код
          </button>
        )}
      </div>
      <p className="paysim__amount">{formatPrice(amount)} ₸</p>
      <p className="paysim__merchant">Storage Spaces · заказ №{orderId}</p>
      {stage === 'expired'
        ? <p className="paysim__timer is-expired">Время на оплату истекло</p>
        : <p className="paysim__timer">Оплатите за <b>{mmss(left)}</b></p>}
      <p className="paysim__hint">{bank.scan}</p>
    </div>
  )
}

function CardStage({ card, amount, phone, outcome, onPaid, onFail }) {
  const brand = secureBrand(card.brand)
  const [stage, setStage] = useState('connect')
  const [code, setCode] = useState(newOtp)
  const [value, setValue] = useState('')
  const [tries, setTries] = useState(OTP_ATTEMPTS)
  const [error, setError] = useState('')
  const [resendIn, setResendIn] = useState(OTP_RESEND_SECONDS)
  const inputRef = useRef(null)

  useEffect(() => {
    if (stage !== 'connect') return
    return later(() => (outcome === 'declined' ? onFail('declined') : setStage('otp')), 1500)
  }, [stage, outcome, onFail])

  useEffect(() => {
    if (stage !== 'otp') return undefined
    inputRef.current?.focus()
    const tick = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(tick)
  }, [stage])

  useEffect(() => {
    if (stage === 'charging') return later(() => (outcome === 'insufficient' ? onFail('insufficient') : setStage('paid')), 1700)
    if (stage === 'paid') return later(onPaid, 1300)
  }, [stage, outcome, onFail, onPaid])

  const submit = (e) => {
    e.preventDefault()
    if (value.length !== 6) return setError('Введите 6 цифр из SMS')
    if (value === code) return setStage('charging')
    const rest = tries - 1
    if (rest <= 0) return onFail('otp')
    setTries(rest)
    setValue('')
    setError(`Неверный код. Осталось попыток: ${rest}`)
    inputRef.current?.focus()
  }

  if (stage === 'connect') return <Status tone="blue" icon={<Loader2 size={30} className="spin" />} title="Связываемся с банком…" text={`${card.brand} •• ${card.last4}`} />
  if (stage === 'charging') return <Status tone="blue" icon={<Loader2 size={30} className="spin" />} title="Проводим оплату…" text="Не закрывайте страницу" />
  if (stage === 'paid') return <Status tone="green" icon={<Check size={30} strokeWidth={3} />} title="Оплачено" text={`${formatPrice(amount)} ₸ · ${card.brand} •• ${card.last4}`} />

  return (
    <form className="paysim__otp" onSubmit={submit} noValidate>
      <div className="paysim__bank"><Logo l={brand.logo} /> {brand.title}</div>
      <h3>Подтверждение платежа</h3>
      <dl className="paysim__lines">
        <div><dt>Магазин</dt><dd>Storage Spaces</dd></div>
        <div><dt>Сумма</dt><dd>{formatPrice(amount)} ₸</dd></div>
        <div><dt>Карта</dt><dd>{card.brand} •• {card.last4}</dd></div>
      </dl>
      <label className="ffield">
        <span className="ffield__label">Код отправлен на {maskPhone(phone)}</span>
        <span className={`input input--strong ${error ? 'is-error' : ''}`}>
          <Lock size={18} />
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => { setValue(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="••••••"
            aria-label="Код из SMS"
          />
        </span>
        {error && <small className="ffield__error" role="alert">{error}</small>}
      </label>
      <p className="otp__demo">Ваш код — <b>{code}</b></p>
      <button type="submit" className="btn btn--primary btn--block">Подтвердить</button>
      <button
        type="button"
        className="paysim__resend"
        disabled={resendIn > 0}
        onClick={() => { setCode(newOtp()); setValue(''); setError(''); setResendIn(OTP_RESEND_SECONDS) }}
      >
        {resendIn > 0 ? `Отправить код повторно через ${resendIn} с` : 'Отправить код повторно'}
      </button>
    </form>
  )
}

export default function PaymentModal({ payment, onSuccess, onClose, onOtherMethod }) {
  const [failure, setFailure] = useState(null)
  const { method, amount, orderId } = payment
  const bank = QR_BANKS[method]

  const close = () => failure && onClose()

  return (
    <Modal open onClose={close} labelledBy="paysim-title" className="paysim">
      <div className="paysim__head">
        <Lock size={16} />
        <h2 id="paysim-title">{bank ? bank.title : 'Оплата картой'}</h2>
        <button type="button" className="paysim__close" onClick={onClose} aria-label="Отменить оплату"><X size={18} /></button>
      </div>
      <div className="paysim__body">
        {failure ? (
          <>
            <Status tone="red" icon={<AlertCircle size={30} />} title={FAILURES[failure].title} text={FAILURES[failure].text} />
            <div className="paysim__actions">
              <button type="button" className="btn btn--primary btn--block" onClick={onClose}>Попробовать ещё раз</button>
              <button type="button" className="btn btn--outline btn--block" onClick={onOtherMethod}>Выбрать другой способ</button>
            </div>
          </>
        ) : bank ? (
          <QrStage bank={bank} amount={amount} orderId={orderId} onPaid={onSuccess} />
        ) : (
          <CardStage
            card={payment.card}
            amount={amount}
            phone={payment.phone}
            outcome={payment.outcome}
            onPaid={onSuccess}
            onFail={setFailure}
          />
        )}
        {!failure && (
          <button type="button" className="paysim__cancel" onClick={onClose}>Отменить оплату</button>
        )}
      </div>
    </Modal>
  )
}
