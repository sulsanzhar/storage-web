import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Check, KeyRound, Loader2, Lock, Phone, Send } from 'lucide-react'
import Icon from '../components/Icon'
import { loginByPhone, requestSms, socialLogin, verifySms } from '../api/auth'
import { useI18n } from '../i18n'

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

export default function LoginPage({ lastPhone, onLogin, onOpenRegister }) {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const out = params.get('out')
  const [method, setMethod] = useState('sms')
  const [phone, setPhone] = useState(lastPhone ? formatPhone(lastPhone) : '+7')
  const [password, setPassword] = useState('')
  const [stage, setStage] = useState('phone')
  const [code, setCode] = useState(['', '', '', ''])
  const [demoCode, setDemoCode] = useState('')
  const [providerMode, setProviderMode] = useState('sandbox')
  const [simulateProviderError, setSimulateProviderError] = useState(false)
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

  const requestCode = async (e) => {
    e?.preventDefault()
    if (digits.length !== 11) return setError('Введите номер полностью')
    setError('')
    setBusy('request')
    try {
      const res = await requestSms({
        phone,
        purpose: 'LOGIN',
        simulateError: simulateProviderError,
      })
      setDemoCode(res.demoCode || '')
      setProviderMode(res.providerMode || 'sandbox')
      setCode(['', '', '', ''])
      setStage('code')
      setTimer(res.retryAfterSec || 30)
      setTimeout(() => boxes.current[0]?.focus(), 50)
    } catch (err) {
      setError(err.message || 'Не удалось отправить SMS-код')
      if (err.details?.retryAfterSec) setTimer(err.details.retryAfterSec)
    } finally {
      setBusy(null)
    }
  }

  const loginPassword = async (e) => {
    e.preventDefault()
    if (digits.length !== 11) return setError('Введите номер полностью')
    if (password.length < 6) return setError('Введите пароль (минимум 6 символов)')
    setError('')
    setBusy('password')
    try {
      const authed = await loginByPhone({ phone, password })
      onLogin(authed)
    } catch (err) {
      setError(err.message || 'Неверный номер или пароль')
    } finally {
      setBusy(null)
    }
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

  const verify = async (e) => {
    e.preventDefault()
    const entered = code.join('')
    if (entered.length < 4) return setError('Введите 4 цифры из SMS')
    setError('')
    setBusy('sms')
    try {
      const authed = await verifySms({ phone, code: entered })
      onLogin(authed)
    } catch (err) {
      setError(err.message || 'Неверный код')
    } finally {
      setBusy(null)
    }
  }

  const social = async (via) => {
    setError('')
    setBusy(via)
    try {
      const authed = await socialLogin(via, { simulateError: simulateProviderError })
      onLogin(authed)
    } catch (err) {
      setError(err.message || 'Ошибка входа через внешний провайдер')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="login">
      <aside className="login__side">
        <Link to="/" className="login__logo">
          <span className="logo__mark"><Icon name="garage" size={20} /></span>
          <span><b>Storage</b><b>Spaces</b></span>
        </Link>
        <h1>{t('login.sideTitle')}</h1>
        <p>{t('login.sideSub')}</p>
      </aside>

      <main className="login__main">
        <div className="login__card">
          {out && stage === 'phone' && (
            <div className="login__notice" role="status">
              {out === 'revoked' ? <AlertCircle size={18} /> : <Check size={18} />}
              <div>
                <b>
                  {out === 'revoked'
                    ? 'Текущая сессия была завершена'
                    : `Вы вышли из аккаунта${out === 'all' ? ' на всех устройствах' : ''}`}
                </b>
                <p>Черновики и переписка сохранены на сервере. Войдите снова, чтобы продолжить.</p>
              </div>
            </div>
          )}

          {stage === 'phone' && (
            <div className="auth__tabs" role="tablist" style={{ marginBottom: 16 }}>
              <button
                type="button"
                role="tab"
                aria-selected={method === 'sms'}
                className={method === 'sms' ? 'is-active' : ''}
                onClick={() => { setMethod('sms'); setError('') }}
              >
                {t('login.bySms')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={method === 'password'}
                className={method === 'password' ? 'is-active' : ''}
                onClick={() => { setMethod('password'); setError('') }}
              >
                {t('login.byPass')}
              </button>
            </div>
          )}

          {stage === 'phone' && method === 'sms' ? (
            <form onSubmit={requestCode} noValidate>
              <h2>{t('login.title')}</h2>
              <p className="login__sub">{t('login.smsSub', { mode: providerMode })}</p>
              <label className="ffield">
                <span className="ffield__label">{t('login.phone')}</span>
                <span className={`input ${error ? 'is-error' : ''}`}>
                  <Phone size={18} />
                  <input
                    value={phone}
                    onChange={(e) => { setPhone(formatPhone(e.target.value)); setError('') }}
                    inputMode="tel"
                    autoComplete="tel"
                    autoFocus
                  />
                </span>
                {error && <small className="ffield__error">{error}</small>}
              </label>
              <button type="submit" className="btn btn--primary btn--block" disabled={busy === 'request'}>
                {busy === 'request' ? <><Loader2 size={18} className="spin" /> {t('login.sending')}</> : t('login.getSms')}
              </button>
            </form>
          ) : stage === 'phone' && method === 'password' ? (
            <form onSubmit={loginPassword} noValidate>
              <h2>{t('login.passTitle')}</h2>
              <p className="login__sub">Тестовые аккаунты: +7 701 234 56 78 (арендатор) или +7 701 555 56 78 (владелец), пароль Password123!</p>
              <label className="ffield">
                <span className="ffield__label">{t('login.phone')}</span>
                <span className={`input ${error ? 'is-error' : ''}`}>
                  <Phone size={18} />
                  <input value={phone} onChange={(e) => { setPhone(formatPhone(e.target.value)); setError('') }} inputMode="tel" autoComplete="tel" />
                </span>
              </label>
              <label className="ffield">
                <span className="ffield__label">{t('login.password')}</span>
                <span className={`input ${error ? 'is-error' : ''}`}>
                  <Lock size={18} />
                  <input type="password" value={password} onChange={(e) => { setPassword(e.target.value); setError('') }} autoComplete="current-password" />
                </span>
                {error && <small className="ffield__error">{error}</small>}
              </label>
              <button type="submit" className="btn btn--primary btn--block" disabled={busy === 'password'}>
                {busy === 'password' ? <><Loader2 size={18} className="spin" /> {t('login.signingIn')}</> : t('nav.login')}
              </button>
            </form>
          ) : (
            <form onSubmit={verify} noValidate>
              <button type="button" className="login__back" onClick={() => { setStage('phone'); setError('') }}><ArrowLeft size={16} /> {t('login.changePhone')}</button>
              <h2>{t('login.enterCode')}</h2>
              <p className="login__sub">{t('login.sentTo', { phone })}</p>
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
              {demoCode && (
                <p className="otp__demo">Тестовый режим ({providerMode}): ваш SMS-код — <b>{demoCode}</b></p>
              )}
              {error && <small className="ffield__error">{error}</small>}
              <button type="submit" className="btn btn--primary btn--block" disabled={busy === 'sms'}>
                {busy === 'sms' ? <><Loader2 size={18} className="spin" /> {t('login.signingIn')}</> : t('nav.login')}
              </button>
              <button type="button" className="login__resend" disabled={timer > 0 || busy === 'request'} onClick={requestCode}>
                {timer > 0 ? t('login.resendIn', { sec: timer }) : t('login.resend')}
              </button>
            </form>
          )}

          <div className="login__or"><span>{t('login.or')}</span></div>
          <div className="login__social">
            <button className="btn btn--outline btn--block" onClick={() => social('google')} disabled={!!busy}>
              {busy === 'google' ? <Loader2 size={18} className="spin" /> : <GoogleMark />} {t('login.google')}
            </button>
            <button className="btn btn--block login__apple" onClick={() => social('apple')} disabled={!!busy}>
              {busy === 'apple' ? <Loader2 size={18} className="spin" /> : <AppleMark />} {t('login.apple')}
            </button>
            <button className="btn btn--block login__tg" onClick={() => social('telegram')} disabled={!!busy}>
              {busy === 'telegram' ? <Loader2 size={18} className="spin" /> : <span className="login__tg-icon"><Send size={12} /></span>} {t('login.tg')}
            </button>
          </div>

          <label className="auth__check" style={{ marginTop: 12, fontSize: 12, opacity: 0.8 }}>
            <input type="checkbox" checked={simulateProviderError} onChange={(e) => setSimulateProviderError(e.target.checked)} />
            <span>Тест провайдеров (sandbox): симулировать ошибку SMS / соцвхода</span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
            <Link to="/" className="login__home" style={{ marginTop: 0 }}><ArrowLeft size={16} /> {t('common.backHome')}</Link>
            {onOpenRegister && (
              <button type="button" className="link-blue" onClick={onOpenRegister}>
                <KeyRound size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> {t('login.createAcc')}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
