import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, Loader2, Phone, Send } from 'lucide-react'
import Icon from '../components/Icon'

function formatPhone(raw) {
  let d = raw.replace(/\D/g, '')
  if ((raw.trim().startsWith('+') || d.length > 10) && /^[78]/.test(d)) d = d.slice(1)
  d = d.slice(0, 10)
  return `+7${d ? ` ${d.slice(0, 3)}` : ''}${d.length > 3 ? ` ${d.slice(3, 6)}` : ''}${d.length > 6 ? ` ${d.slice(6, 8)}` : ''}${d.length > 8 ? ` ${d.slice(8, 10)}` : ''}`
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.2z" />
      <path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.1 15.5 46 24 46z" />
      <path fill="#FBBC05" d="M11.8 28.3c-.4-1.3-.7-2.8-.7-4.3s.3-3 .7-4.3v-5.7H4.5C3 17 2 20.4 2 24s1 7 2.5 10l7.3-5.7z" />
      <path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.1 29.9 2 24 2 15.5 2 8.1 6.9 4.5 14l7.3 5.7c1.7-5.2 6.5-9 12.2-9z" />
    </svg>
  )
}

function AppleMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.5 1.3-.1 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.6-1-2.6-4.2zM14 4.9c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" />
    </svg>
  )
}

export default function LoginPage({ lastPhone, onLogin }) {
  const [params] = useSearchParams()
  const out = params.get('out')
  const [phone, setPhone] = useState(lastPhone ? formatPhone(lastPhone) : '+7')
  const [stage, setStage] = useState('phone')
  const [code, setCode] = useState(['', '', '', ''])
  const [sent, setSent] = useState('')
  const [timer, setTimer] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const boxes = useRef([])

  useEffect(() => {
    if (!timer) return
    const t = setTimeout(() => setTimer(timer - 1), 1000)
    return () => clearTimeout(t)
  }, [timer])

  const digits = phone.replace(/\D/g, '')

  const requestCode = (e) => {
    e?.preventDefault()
    if (digits.length !== 11) return setError('Введите номер полностью')
    setError('')
    setSent(String(1000 + Math.floor(Math.random() * 9000)))
    setCode(['', '', '', ''])
    setStage('code')
    setTimer(60)
    setTimeout(() => boxes.current[0]?.focus(), 50)
  }

  const typeDigit = (i, v) => {
    const d = v.replace(/\D/g, '')
    if (d.length > 1) {
      const all = d.slice(0, 4).split('')
      setCode([0, 1, 2, 3].map((k) => all[k] || ''))
      boxes.current[Math.min(all.length, 3)]?.focus()
      return
    }
    const next = [...code]
    next[i] = d
    setCode(next)
    setError('')
    if (d && i < 3) boxes.current[i + 1]?.focus()
  }

  const verify = (e) => {
    e.preventDefault()
    const entered = code.join('')
    if (entered.length < 4) return setError('Введите 4 цифры из SMS')
    if (entered !== sent) return setError('Неверный код. Проверьте SMS и попробуйте ещё раз')
    setBusy('sms')
    setTimeout(() => onLogin({ phone }), 500)
  }

  const social = (via) => {
    setBusy(via)
    setTimeout(() => onLogin({ phone: lastPhone || '+7 701 234 56 78' }), 700)
  }

  return (
    <div className="login">
      <aside className="login__side">
        <Link to="/" className="login__logo">
          <span className="logo__mark"><Icon name="garage" size={20} /></span>
          <span><b>Storage</b><b>Spaces</b></span>
        </Link>
        <h1>Места для хранения рядом с домом</h1>
        <p>Гаражи, кладовые и боксы от владельцев. Бронь, переписка и квитанции — в одном кабинете.</p>
      </aside>

      <main className="login__main">
        <div className="login__card">
          {out && stage === 'phone' && (
            <div className="login__notice" role="status">
              <Check size={18} />
              <div>
                <b>Вы вышли из аккаунта{out === 'all' ? ' на всех устройствах' : ''}</b>
                <p>Черновики и переписка сохранены. Войдите снова, чтобы продолжить.</p>
              </div>
            </div>
          )}

          {stage === 'phone' ? (
            <form onSubmit={requestCode} noValidate>
              <h2>Вход в Storage Spaces</h2>
              <p className="login__sub">По номеру телефона — пришлём код в SMS</p>
              <label className="ffield">
                <span className="ffield__label">Номер телефона</span>
                <span className={`input ${error ? 'is-error' : ''}`}><Phone size={18} /><input value={phone} onChange={(e) => { setPhone(formatPhone(e.target.value)); setError('') }} inputMode="tel" autoComplete="tel" autoFocus /></span>
                {error && <small className="ffield__error">{error}</small>}
              </label>
              <button type="submit" className="btn btn--primary btn--block">Получить код по SMS</button>
            </form>
          ) : (
            <form onSubmit={verify} noValidate>
              <button type="button" className="login__back" onClick={() => { setStage('phone'); setError('') }}><ArrowLeft size={16} /> Изменить номер</button>
              <h2>Введите код из SMS</h2>
              <p className="login__sub">Отправили на {phone}</p>
              <div className="otp" role="group" aria-label="Код из SMS">
                {code.map((c, i) => (
                  <input
                    key={i}
                    ref={(el) => (boxes.current[i] = el)}
                    value={c}
                    inputMode="numeric"
                    autoComplete={i === 0 ? 'one-time-code' : 'off'}
                    aria-label={`Цифра ${i + 1}`}
                    className={error ? 'is-error' : ''}
                    onChange={(e) => typeDigit(i, e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Backspace' && !c && i > 0) boxes.current[i - 1]?.focus() }}
                  />
                ))}
              </div>
              <p className="otp__demo">Демо-режим: SMS не отправляется, ваш код — <b>{sent}</b></p>
              {error && <small className="ffield__error">{error}</small>}
              <button type="submit" className="btn btn--primary btn--block" disabled={busy === 'sms'}>
                {busy === 'sms' ? <><Loader2 size={18} className="spin" /> Входим…</> : 'Войти'}
              </button>
              <button type="button" className="login__resend" disabled={timer > 0} onClick={requestCode}>
                {timer > 0 ? `Отправить код повторно через ${timer} с` : 'Отправить код повторно'}
              </button>
            </form>
          )}

          <div className="login__or"><span>или</span></div>
          <div className="login__social">
            <button className="btn btn--outline btn--block" onClick={() => social('google')} disabled={!!busy}>{busy === 'google' ? <Loader2 size={18} className="spin" /> : <GoogleMark />} Продолжить с Google</button>
            <button className="btn btn--block login__apple" onClick={() => social('apple')} disabled={!!busy}>{busy === 'apple' ? <Loader2 size={18} className="spin" /> : <AppleMark />} Продолжить с Apple</button>
            <button className="btn btn--block login__tg" onClick={() => social('tg')} disabled={!!busy}>{busy === 'tg' ? <Loader2 size={18} className="spin" /> : <span className="login__tg-icon"><Send size={12} /></span>} Продолжить через Telegram</button>
          </div>
          <Link to="/" className="login__home"><ArrowLeft size={16} /> На главную</Link>
        </div>
      </main>
    </div>
  )
}
