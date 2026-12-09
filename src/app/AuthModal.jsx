import { useState } from 'react'
import { Eye, EyeOff, KeyRound, Lock, Phone, User, X } from 'lucide-react'
import Modal from '../components/Modal'
import Logo from '../components/Logo'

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

  const isSignup = mode === 'signup'

  const submit = (e) => {
    e.preventDefault()
    const digits = phone.replace(/\D/g, '')
    if (isSignup && name.trim().split(/\s+/).length < 2) return setError('Укажите имя и фамилию')
    if (digits.length < 11) return setError('Введите номер телефона полностью')
    if (password.length < 6) return setError('Пароль — минимум 6 символов')
    if (isSignup && !agree) return setError('Нужно согласие с правилами платформы')
    setError('')
    onAuth({ name: isSignup ? name.trim() : null, phone, role })
  }

  return (
    <Modal open={!!mode} onClose={onClose} labelledBy="auth-title" className="auth">
      <button className="modal__close" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      <Logo />
      <h2 id="auth-title">{isSignup ? 'Создайте аккаунт' : 'С возвращением'}</h2>
      <p className="auth__sub">
        {isSignup ? 'Арендуйте места для хранения или сдавайте свои — в одном аккаунте.' : 'Войдите, чтобы управлять арендой и бронированиями.'}
      </p>

      <div className="auth__tabs" role="tablist">
        <button role="tab" aria-selected={isSignup} className={isSignup ? 'is-active' : ''} onClick={() => { onMode('signup'); setError('') }}>Регистрация</button>
        <button role="tab" aria-selected={!isSignup} className={!isSignup ? 'is-active' : ''} onClick={() => { onMode('login'); setError('') }}>Вход</button>
      </div>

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
          <input value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="+7 (700) 000-00-00" inputMode="tel" autoComplete="tel" />
        </label>
        <label className="input">
          <Lock size={18} />
          <input type={showPass ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Пароль" autoComplete={isSignup ? 'new-password' : 'current-password'} />
          <button type="button" className="input__eye" onClick={() => setShowPass(!showPass)} aria-label={showPass ? 'Скрыть пароль' : 'Показать пароль'}>
            {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </label>

        {isSignup ? (
          <label className="auth__check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>Принимаю <a href="#terms">пользовательское соглашение</a> и <a href="#privacy">политику конфиденциальности</a></span>
          </label>
        ) : (
          <a className="auth__forgot" href="#reset"><KeyRound size={14} /> Забыли пароль?</a>
        )}

        {error && <p className="auth__error" role="alert">{error}</p>}

        <button type="submit" className="btn btn--primary btn--block">
          {isSignup ? 'Зарегистрироваться' : 'Войти'}
        </button>
      </form>
    </Modal>
  )
}
