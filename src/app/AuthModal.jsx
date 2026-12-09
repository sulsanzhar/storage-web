import { useState } from 'react'
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Lock, Phone, User, X } from 'lucide-react'
import Modal from '../components/Modal'
import Logo from '../components/Logo'
import { api } from '../api/client'

const ROLES = ['Арендатор', 'Владелец']

function formatPhone(raw) {
  let d = raw.replace(/\D/g, '')
  if ((raw.trim().startsWith('+') || d.length > 10) && /^[78]/.test(d)) d = d.slice(1)
  d = d.slice(0, 10)
  let out = '+7'
  if (d.length) out += ` (${d.slice(0, 3)}`
  if (d.length >= 3) out += ')'
  if (d.length > 3) out += ` ${d.slice(3, 6)}`
  if (d.length > 6) out += `-${d.slice(6, 8)}`
  if (d.length > 8) out += `-${d.slice(8, 10)}`
  return out
}

export default function AuthModal({ mode, onMode, onClose, onAuth }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('Арендатор')
  const [agree, setAgree] = useState(true)
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Password reset state
  const [resetStage, setResetStage] = useState('phone')
  const [resetCode, setResetCode] = useState('')
  const [demoCode, setDemoCode] = useState('')
  const [newPassword, setNewPassword] = useState('')

  const isSignup = mode === 'signup'
  const isReset = mode === 'reset'

  const submit = async (e) => {
    e.preventDefault()
    const digits = phone.replace(/\D/g, '')
    if (isSignup && name.trim().split(/\s+/).length < 2) return setError('Укажите имя и фамилию')
    if (digits.length < 11) return setError('Введите номер телефона полностью')

    setError('')
    setBusy(true)
    try {
      if (isReset) {
        if (resetStage === 'phone') {
          const res = await api.requestSms({ phone, purpose: 'password_reset' })
          setDemoCode(res.demoCode || '')
          setResetStage('confirm')
        } else {
          if (resetCode.replace(/\D/g, '').length !== 4) {
            setError('Введите 4 цифры из SMS')
            setBusy(false)
            return
          }
          if (newPassword.length < 8) {
            setError('Новый пароль — минимум 8 символов')
            setBusy(false)
            return
          }
          const res = await api.resetPasswordConfirm({ phone, code: resetCode, newPassword })
          setResetStage('phone')
          setResetCode('')
          setNewPassword('')
          setDemoCode('')
          onAuth(res.user)
        }
        return
      }

      if (password.length < 6) {
        setError('Пароль — минимум 6 символов')
        return
      }
      if (isSignup && !agree) {
        setError('Нужно согласие с правилами платформы')
        return
      }

      const res = isSignup
        ? await api.register({ name: name.trim(), phone, password, role, agreeTerms: agree })
        : await api.login({ phone, password })
      onAuth(res.user)
    } catch (err) {
      setError(err.message || 'Не удалось выполнить запрос')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={!!mode} onClose={onClose} labelledBy="auth-title" className="auth">
      <button className="modal__close" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      <Logo />
      <h2 id="auth-title">
        {isReset ? 'Восстановление пароля' : isSignup ? 'Создайте аккаунт' : 'С возвращением'}
      </h2>
      <p className="auth__sub">
        {isReset
          ? 'Подтвердите номер телефона по SMS и задайте новый пароль.'
          : isSignup
            ? 'Арендуйте места для хранения или сдавайте свои — в одном аккаунте.'
            : 'Войдите по паролю или перейдите к входу по SMS.'}
      </p>

      {!isReset ? (
        <div className="auth__tabs" role="tablist">
          <button role="tab" aria-selected={isSignup} className={isSignup ? 'is-active' : ''} onClick={() => { onMode('signup'); setError('') }}>Регистрация</button>
          <button role="tab" aria-selected={!isSignup} className={!isSignup ? 'is-active' : ''} onClick={() => { onMode('login'); setError('') }}>Вход</button>
        </div>
      ) : (
        <button type="button" className="login__back" onClick={() => { onMode('login'); setResetStage('phone'); setError('') }}>
          <ArrowLeft size={15} /> Вернуться ко входу
        </button>
      )}

      <form onSubmit={submit} noValidate>
        {isSignup && (
          <>
            <span className="auth__label">Я хочу</span>
            <div className="auth__roles">
              {ROLES.map((r) => (
                <button type="button" key={r} className={role === r ? 'is-active' : ''} aria-pressed={role === r} onClick={() => setRole(r)}>
                  {r === 'Арендатор' ? 'Арендовать место' : 'Сдавать помещение'}
                </button>
              ))}
            </div>
            <label className="input">
              <User size={18} />
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя и фамилия" autoComplete="name" />
            </label>
          </>
        )}

        <label className="input">
          <Phone size={18} />
          <input
            value={phone}
            onChange={(e) => setPhone(formatPhone(e.target.value))}
            placeholder="+7 (700) 000-00-00"
            inputMode="tel"
            autoComplete="tel"
            readOnly={isReset && resetStage === 'confirm'}
          />
        </label>

        {isReset && resetStage === 'confirm' && (
          <>
            {demoCode && (
              <p className="otp__demo">Тестовый SMS-провайдер (sandbox): код восстановления — <b>{demoCode}</b></p>
            )}
            <label className="input">
              <KeyRound size={18} />
              <input
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4-значный код из SMS"
                inputMode="numeric"
              />
            </label>
            <label className="input">
              <Lock size={18} />
              <input
                type={showPass ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Новый пароль (минимум 8 символов)"
                autoComplete="new-password"
              />
              <button type="button" className="input__eye" onClick={() => setShowPass(!showPass)} aria-label={showPass ? 'Скрыть пароль' : 'Показать пароль'}>
                {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </label>
          </>
        )}

        {!isReset && (
          <label className="input">
            <Lock size={18} />
            <input
              type={showPass ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Пароль"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
            />
            <button type="button" className="input__eye" onClick={() => setShowPass(!showPass)} aria-label={showPass ? 'Скрыть пароль' : 'Показать пароль'}>
              {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </label>
        )}

        {isSignup ? (
          <label className="auth__check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>Принимаю <a href="#terms">пользовательское соглашение</a> и <a href="#privacy">политику конфиденциальности</a></span>
          </label>
        ) : !isReset ? (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <button
              type="button"
              className="auth__forgot"
              style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
              onClick={() => { onMode('reset'); setResetStage('phone'); setError('') }}
            >
              <KeyRound size={14} /> Забыли пароль?
            </button>
            <button
              type="button"
              className="link-blue"
              onClick={() => onMode('login-page')}
            >
              Вход по SMS / соцсети
            </button>
          </div>
        ) : null}

        {error && <p className="auth__error" role="alert">{error}</p>}

        <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
          {busy ? (
            <><Loader2 size={18} className="spin" /> Подождите…</>
          ) : isReset ? (
            resetStage === 'phone' ? 'Отправить код по SMS' : 'Сохранить новый пароль'
          ) : isSignup ? (
            'Зарегистрироваться'
          ) : (
            'Войти'
          )}
        </button>
      </form>
    </Modal>
  )
}
