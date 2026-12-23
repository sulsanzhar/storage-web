import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, Bell, Camera, Check, ChevronDown, CreditCard, Eye, EyeOff, Info, Landmark, Loader2, Lock, LogOut, Mail, MapPin,
  Monitor, Plus, Send, Smartphone, Trash2, Upload, User, Wallet, X,
} from 'lucide-react'
import Avatar from '../components/Avatar'
import { useToast } from '../components/Toast'
import { useStore } from '../app/store'
import ProfileShell from './ProfileShell'
import ConfirmModal from './ConfirmModal'
import { Logo } from './CheckoutPage'
import { hasAccessToken } from '../api/client'
import { addPayoutMethod, deletePayoutMethod, fetchOwnerPayouts, fetchPayoutMethods, setDefaultPayoutMethod } from '../api/rentals'
import { fmtDate, plural, rentalStatus } from './rentalData'
import {
  changePassword,
  confirmPhoneChange,
  deleteAvatar,
  fetchSessions,
  requestPhoneChange,
  revokeOtherSessions,
  revokeSession,
  updateMe,
  uploadAvatar,
} from '../api/auth'
import { saveNotificationSettings } from '../api/notifications'
import { useI18n } from '../i18n'

const TABS = [
  { id: 'personal', labelKey: 'settings.personal', Icon: User },
  { id: 'security', labelKey: 'settings.security', Icon: Lock },
  { id: 'notifications', labelKey: 'settings.notifications', Icon: Bell },
  { id: 'payouts', labelKey: 'settings.payouts', Icon: Wallet },
]

const CITIES = ['Алматы', 'Астана', 'Шымкент', 'Караганда', 'Актобе', 'Атырау', 'Павлодар', 'Усть-Каменогорск']
const BANKS = ['Kaspi Bank', 'Halyk Bank', 'Freedom Bank', 'ForteBank', 'Jusan Bank', 'Bank CenterCredit', 'Bereke Bank']
const digits = (v) => v.replace(/\D/g, '')

function formatSessionMeta(s) {
  const dt = s.lastActiveAt || s.createdAt
  const d = dt ? new Date(dt) : null
  const when = d
    ? `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    : ''
  return [s.browser, s.ipAddress, when ? `активность ${when}` : null].filter(Boolean).join(' · ')
}

function Toggle({ checked, disabled = false, onChange, label }) {
  return (
    <label className="tgl">
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="switch" aria-hidden="true" />
    </label>
  )
}

function Field({ label, required, error, hint, children }) {
  return (
    <label className="ffield">
      <span className="ffield__label">{label} {required && <i>*</i>}</span>
      {children}
      {error ? <small className="ffield__error">{error}</small> : hint ? <small className="ffield__hint">{hint}</small> : null}
    </label>
  )
}

function PersonalTab() {
  const { user, updateUser, rentals, myListings, deleteAccount } = useStore()
  const toast = useToast()
  const fileRef = useRef(null)
  const [first0, ...rest0] = (user.name || '').split(' ')
  const last0 = rest0.join(' ')
  const initial = useMemo(
    () => ({ first: user.firstName || first0 || '', last: user.lastName || last0 || '', phone: user.phone || '', email: user.email || '', city: user.city || 'Алматы' }),
    [user.firstName, user.lastName, first0, last0, user.phone, user.email, user.city],
  )
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [editPhone, setEditPhone] = useState(false)
  const [phoneStep, setPhoneStep] = useState('idle')
  const [phoneCode, setPhoneCode] = useState('')
  const [phoneDemoCode, setPhoneDemoCode] = useState('')
  const [phoneBusy, setPhoneBusy] = useState(false)
  const [cityOpen, setCityOpen] = useState(false)
  const [del, setDel] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  useEffect(() => {
    setForm(initial)
  }, [initial])

  const profileDirty =
    form.first !== initial.first ||
    form.last !== initial.last ||
    form.email !== initial.email ||
    form.city !== initial.city
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setErrors({}) }

  const onUploadPhoto = async (file) => {
    if (!file) return
    if (!/image\/(jpeg|png)/.test(file.type)) return toast('Нужен файл JPG или PNG')
    if (file.size > 5 * 1024 * 1024) return toast('Фото больше 5 МБ')
    try {
      const updated = await uploadAvatar(file)
      updateUser(updated)
      toast('Фото профиля обновлено')
    } catch (err) {
      toast(err.message || 'Не удалось загрузить фото')
    }
  }

  const onRemovePhoto = async () => {
    try {
      const updated = await deleteAvatar()
      updateUser(updated)
      toast('Фото удалено')
    } catch (err) {
      toast(err.message || 'Не удалось удалить фото')
    }
  }

  const onRequestPhoneSms = async () => {
    if (digits(form.phone).length < 11) {
      setErrors({ phone: 'Введите номер полностью' })
      return
    }
    setPhoneBusy(true)
    setErrors({})
    try {
      const res = await requestPhoneChange(form.phone)
      setPhoneDemoCode(res.demoCode || '')
      setPhoneCode('')
      setPhoneStep('code')
      toast('Код подтверждения отправлен по SMS')
    } catch (err) {
      setErrors({ phone: err.message || 'Не удалось отправить SMS' })
    } finally {
      setPhoneBusy(false)
    }
  }

  const onConfirmPhoneSms = async () => {
    if (digits(phoneCode).length !== 4) {
      setErrors({ phone: 'Введите 4 цифры из SMS' })
      return
    }
    setPhoneBusy(true)
    setErrors({})
    try {
      const updated = await confirmPhoneChange(form.phone, phoneCode)
      updateUser(updated)
      setEditPhone(false)
      setPhoneStep('idle')
      setPhoneCode('')
      setPhoneDemoCode('')
      toast('Номер телефона подтверждён и обновлён')
    } catch (err) {
      setErrors({ phone: err.message || 'Неверный код' })
    } finally {
      setPhoneBusy(false)
    }
  }

  const save = async () => {
    const e = {}
    if (!form.first.trim()) e.first = 'Укажите имя'
    if (!form.last.trim()) e.last = 'Укажите фамилию'
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Проверьте email'
    setErrors(e)
    if (Object.keys(e).length) return

    setSaving(true)
    try {
      const updated = await updateMe({
        firstName: form.first.trim(),
        lastName: form.last.trim(),
        email: form.email.trim(),
        city: form.city,
      })
      updateUser(updated)
      toast('Изменения сохранены')
    } catch (err) {
      toast(err.message || 'Не удалось сохранить изменения')
    } finally {
      setSaving(false)
    }
  }

  const active = rentals.filter((r) => !r.completed && r.status !== 'CANCELLED' && rentalStatus({ ...r, start: r.start || r.startDate, end: r.end || r.endDate }) !== 'done')
  const lastEnd = active.map((r) => r.end || r.endDate).filter(Boolean).sort().at(-1)
  const listingsCount = myListings.length

  return (
    <>
      <div className="settings-grid settings-grid--personal">
        <section className="panel photo-card">
          <h2>Фото профиля</h2>
          <div className="photo-card__avatar">
            <Avatar name={user.name} photo={user.photo} className="avatar--xxl" />
            <button className="photo-card__cam" aria-label="Загрузить фото" onClick={() => fileRef.current.click()}><Camera size={15} /></button>
          </div>
          <div className="photo-card__actions">
            <button className="btn btn--soft btn--sm" onClick={() => fileRef.current.click()}><Upload size={16} /> Загрузить фото</button>
            <button className="btn btn--outline btn--sm" disabled={!user.photo} onClick={onRemovePhoto}>Удалить</button>
          </div>
          <p>JPG или PNG, до 5 МБ. Фото видят владельцы и арендаторы в чате.</p>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => { onUploadPhoto(e.target.files[0]); e.target.value = '' }} />
        </section>

        <section className="panel">
          <h2>Личные данные</h2>
          <div className="form-grid form-grid--2">
            <Field label="Имя" required error={errors.first}><span className={`input ${errors.first ? 'is-error' : ''}`}><input value={form.first} onChange={(e) => set({ first: e.target.value })} autoComplete="given-name" /></span></Field>
            <Field label="Фамилия" required error={errors.last}><span className={`input ${errors.last ? 'is-error' : ''}`}><input value={form.last} onChange={(e) => set({ last: e.target.value })} autoComplete="family-name" /></span></Field>
          </div>
          <div className="form-grid">
            <Field label="Номер телефона" error={errors.phone}>
              <span className={`input ${errors.phone ? 'is-error' : ''}`}>
                <input value={form.phone} readOnly={!editPhone || phoneStep === 'code'} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" />
                {!editPhone && form.phone === user.phone && user.phoneVerified && <span className="sms-ok"><Check size={12} strokeWidth={3} /> Подтверждён по SMS</span>}
                {editPhone && phoneStep === 'idle' && (
                  <button type="button" className="link-blue" disabled={phoneBusy} onClick={onRequestPhoneSms}>
                    {phoneBusy ? 'Отправка…' : 'Получить код'}
                  </button>
                )}
                <button
                  type="button"
                  className="link-blue"
                  onClick={() => {
                    setEditPhone(!editPhone)
                    setPhoneStep('idle')
                    setPhoneCode('')
                    setPhoneDemoCode('')
                    set({ phone: user.phone })
                  }}
                >
                  {editPhone ? 'Отмена' : 'Изменить'}
                </button>
              </span>
            </Field>
            {editPhone && phoneStep === 'code' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {phoneDemoCode && <p className="otp__demo">Тестовый SMS-код для смены номера: <b>{phoneDemoCode}</b></p>}
                <div style={{ display: 'flex', gap: 8 }}>
                  <span className="input" style={{ flex: 1 }}>
                    <input
                      value={phoneCode}
                      onChange={(e) => setPhoneCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="4 цифры из SMS"
                      inputMode="numeric"
                    />
                  </span>
                  <button type="button" className="btn btn--primary btn--sm" disabled={phoneBusy} onClick={onConfirmPhoneSms}>
                    {phoneBusy ? <Loader2 size={16} className="spin" /> : 'Подтвердить номер'}
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="form-grid form-grid--2">
            <Field label="Email" error={errors.email}><span className={`input ${errors.email ? 'is-error' : ''}`}><Mail size={18} /><input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} autoComplete="email" /></span></Field>
            <Field label="Город проживания">
              <span className="select-wrap">
                <button type="button" className="input input--btn" onClick={() => setCityOpen(!cityOpen)} aria-expanded={cityOpen}><MapPin size={18} /> <span>{form.city}</span> <ChevronDown size={17} /></button>
                {cityOpen && (
                  <ul className="pop pop--select" role="listbox">
                    {CITIES.map((c) => <li key={c}><button type="button" role="option" aria-selected={c === form.city} onClick={() => { set({ city: c }); setCityOpen(false) }}>{c} {c === form.city && <Check size={15} />}</button></li>)}
                  </ul>
                )}
              </span>
            </Field>
          </div>
          <div className="panel__foot">
            <button className="btn btn--outline" disabled={!profileDirty || saving} onClick={() => { setForm(initial); setErrors({}); setEditPhone(false) }}>Отменить</button>
            <button className="btn btn--primary" disabled={!profileDirty || saving} onClick={save}>
              {saving ? <Loader2 size={18} className="spin" /> : <Check size={18} />} Сохранить изменения
            </button>
          </div>
        </section>
      </div>

      <section className="danger">
        <span className="danger__icon"><AlertTriangle size={22} /></span>
        <div>
          <b>Danger Zone · Удаление аккаунта</b>
          <p>Аккаунт, объявления, история аренд и переписка будут удалены безвозвратно. Активные и будущие аренды проверяются на сервере.</p>
        </div>
        <button className="btn btn--danger-solid" onClick={() => { setConfirmText(''); setDel(true) }}><Trash2 size={17} /> Удалить аккаунт</button>
      </section>

      <ConfirmModal
        open={del}
        icon={<AlertTriangle size={22} />}
        title="Удалить аккаунт?"
        text="Действие необратимо. Будут удалены:"
        confirmLabel="Удалить навсегда"
        disabled={confirmText.trim().toUpperCase() !== 'УДАЛИТЬ'}
        onCancel={() => setDel(false)}
        onConfirm={() => { setDel(false); deleteAccount() }}
      >
        <ul className="del-list">
          <li><X size={15} /> Профиль, фото и подтверждённый номер</li>
          <li><X size={15} /> {listingsCount} {listingsCount === 1 ? 'объявление' : listingsCount >= 2 && listingsCount <= 4 ? 'объявления' : 'объявлений'} — они будут сняты с публикации</li>
          <li><X size={15} /> История аренд, квитанции и переписка в чате</li>
        </ul>
        {active.length > 0 && (
          <div className="del-warn">
            <AlertTriangle size={18} />
            <div>
              <b>Найдены активные аренды до {fmtDate(lastEnd)}</b>
              <small>Сервер дополнительно проверит текущие и будущие аренды перед удалением.</small>
            </div>
          </div>
        )}
        <label className="ffield">
          <span className="ffield__label">Введите УДАЛИТЬ для подтверждения</span>
          <span className="input input--strong"><input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoFocus /></span>
        </label>
      </ConfirmModal>
    </>
  )
}

function strength(pw) {
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/\d/.test(pw) && /[a-zа-я]/i.test(pw)) score++
  if (/[A-ZА-Я]/.test(pw) && /[^\w\s]/.test(pw)) score++
  const labels = ['Слишком короткий', 'Слабый пароль', 'Средний пароль', 'Надёжный пароль', 'Очень надёжный пароль']
  const parts = [`${pw.length} символов`]
  if (/\d/.test(pw) && /[a-zа-я]/i.test(pw)) parts.push('есть цифры и буквы')
  return { score, label: labels[score], detail: parts.join(', ') }
}

function PasswordInput({ value, onChange, error, strong, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <span className={`input ${error ? 'is-error' : strong ? 'input--strong' : ''}`}>
      <Lock size={18} />
      <input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} />
      <button type="button" className="input__eye" onClick={() => setShow(!show)} aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
    </span>
  )
}

function SecurityTab() {
  const toast = useToast()
  const [pw, setPw] = useState({ current: '', next: '', repeat: '' })
  const [error, setError] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [sessions, setSessions] = useState([])
  const [loadingSessions, setLoadingSessions] = useState(true)
  const st = strength(pw.next)
  const mismatch = pw.repeat && pw.repeat !== pw.next

  useEffect(() => {
    let active = true
    fetchSessions()
      .then((list) => {
        if (active && Array.isArray(list)) setSessions(list)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSessions(false)
      })
    return () => { active = false }
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    if (!pw.current) return setError('Введите текущий пароль')
    if (pw.next.length < 8) return setError('Новый пароль — минимум 8 символов')
    if (pw.next === pw.current) return setError('Новый пароль совпадает с текущим')
    if (mismatch || !pw.repeat) return setError('Пароли не совпадают')
    setError('')
    setPwBusy(true)
    try {
      await changePassword(pw.current, pw.next)
      setPw({ current: '', next: '', repeat: '' })
      toast('Пароль обновлён')
    } catch (err) {
      setError(err.message || 'Не удалось обновить пароль')
    } finally {
      setPwBusy(false)
    }
  }

  const revokeOne = async (s) => {
    try {
      await revokeSession(s.id)
      setSessions((l) => l.filter((x) => x.id !== s.id))
      toast(`Сессия «${s.deviceName}» завершена`)
    } catch (err) {
      toast(err.message || 'Не удалось завершить сессию')
    }
  }

  const revokeOthers = async () => {
    try {
      await revokeOtherSessions()
      setSessions((l) => l.filter((x) => x.current))
      toast('Все другие сессии завершены')
    } catch (err) {
      toast(err.message || 'Не удалось завершить сессии')
    }
  }

  const others = sessions.filter((s) => !s.current)

  return (
    <div className="settings-grid">
      <form className="panel" onSubmit={submit} noValidate>
        <h2>Смена пароля</h2>
        <div className="form-grid">
          <Field label="Текущий пароль"><PasswordInput value={pw.current} onChange={(v) => { setPw({ ...pw, current: v }); setError('') }} autoComplete="current-password" /></Field>
          <div>
            <Field label="Новый пароль"><PasswordInput value={pw.next} strong={pw.next.length > 0} onChange={(v) => { setPw({ ...pw, next: v }); setError('') }} autoComplete="new-password" /></Field>
            {pw.next && (
              <>
                <div className={`pw-meter pw-meter--${st.score}`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < st.score ? 'is-on' : ''} />)}</div>
                <small className={`pw-label pw-label--${st.score}`}>{st.label} · {st.detail}</small>
              </>
            )}
          </div>
          <Field label="Повторите новый пароль" error={mismatch ? 'Пароли не совпадают' : ''}><PasswordInput value={pw.repeat} error={mismatch} onChange={(v) => { setPw({ ...pw, repeat: v }); setError('') }} autoComplete="new-password" /></Field>
        </div>
        {error && <p className="order__error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--primary btn--block" disabled={pwBusy}>
          {pwBusy ? <><Loader2 size={18} className="spin" /> Обновляем…</> : 'Обновить пароль'}
        </button>
      </form>

      <section className="panel">
        <div className="panel__title panel__title--top">
          <div>
            <h2>Активные сессии</h2>
            <p className="panel__sub">Если не узнаёте устройство — завершите сессию и смените пароль</p>
          </div>
          <span className="soft-pill">{sessions.length} {plural(sessions.length, ['устройство', 'устройства', 'устройств'])}</span>
        </div>
        {loadingSessions ? (
          <p className="panel__sub">Загрузка активных устройств…</p>
        ) : (
          <ul className="sessions">
            {sessions.map((s) => {
              const DevIcon = s.deviceType === 'mobile' ? Smartphone : Monitor
              return (
                <li key={s.id}>
                  <span className="sessions__icon"><DevIcon size={19} /></span>
                  <span className="sessions__info">
                    <b>{s.deviceName} {s.current && <span className="here">Это устройство</span>}</b>
                    <small>{formatSessionMeta(s)}</small>
                  </span>
                  {s.current ? <span className="sessions__now">Активна сейчас</span> : (
                    <button className="sessions__end" onClick={() => revokeOne(s)}>Завершить</button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        <button className="btn btn--danger btn--sm" disabled={!others.length} onClick={revokeOthers}>
          <LogOut size={17} /> Завершить все другие сессии
        </button>
      </section>
    </div>
  )
}

const CHANNELS = [
  { id: 'push', label: 'Push в браузере', Icon: Bell },
  { id: 'tg', label: 'Telegram', Icon: Send },
  { id: 'sms', label: 'SMS', Icon: Smartphone },
  { id: 'email', label: 'Email', Icon: Mail },
]
const EVENTS = [
  { id: 'chat', title: 'Новые сообщения в чате', hint: 'Когда владелец или арендатор пишет вам' },
  { id: 'status', title: 'Статусы заявок и модерации', hint: 'Заявка принята или отклонена, объявление опубликовано или отклонено' },
  { id: 'remind', title: 'Напоминание об окончании аренды за 3 дня', hint: 'Успеете продлить аренду или освободить помещение' },
  { id: 'promo', title: 'Акции и новости', hint: 'Скидки, новые функции и полезные статьи — не чаще раза в неделю' },
]
const DEFAULT_MATRIX = {
  chat: { push: true, tg: true, sms: false, email: false },
  status: { push: true, tg: true, sms: true, email: true },
  remind: { push: true, tg: true, sms: true, email: false },
  promo: { push: false, tg: false, sms: false, email: true },
}

function NotificationsTab() {
  const { settings, updateSettings } = useStore()
  const toast = useToast()
  const [matrix, setMatrix] = useState(settings.matrix || DEFAULT_MATRIX)
  const [tg, setTg] = useState(settings.telegram ?? false)
  const [tgUsername, setTgUsername] = useState(settings.telegramUsername || '')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (settings.matrix) setMatrix(settings.matrix)
    if (typeof settings.telegram === 'boolean') setTg(settings.telegram)
    if (settings.telegramUsername !== undefined) setTgUsername(settings.telegramUsername || '')
  }, [settings.matrix, settings.telegram, settings.telegramUsername])

  const saved = { matrix: settings.matrix || DEFAULT_MATRIX, tg: settings.telegram ?? false }
  const dirty = JSON.stringify({ matrix, tg }) !== JSON.stringify(saved)

  const flip = (ev, ch, v) => setMatrix((m) => ({ ...m, [ev]: { ...m[ev], [ch]: v } }))

  const save = async () => {
    setSaving(true)
    try {
      const res = await saveNotificationSettings({
        matrix,
        telegramConnected: tg,
        telegramUsername: tgUsername || undefined,
      })
      updateSettings({
        matrix: res.matrix,
        telegram: res.telegramConnected,
        telegramUsername: res.telegramUsername,
      })
      setTgUsername(res.telegramUsername || '')
      toast('Настройки уведомлений сохранены')
    } catch (err) {
      toast(err.message || 'Не удалось сохранить настройки')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <section className="panel">
        <h2>Каналы оповещений</h2>
        <p className="panel__sub">Выберите, где получать уведомления о каждом событии</p>
        <div className="nmatrix" role="table">
          <div className="nmatrix__row nmatrix__row--head" role="row">
            <span role="columnheader">Событие</span>
            {CHANNELS.map((c) => <span key={c.id} role="columnheader"><c.Icon size={15} /> {c.label}</span>)}
          </div>
          {EVENTS.map((ev) => (
            <div key={ev.id} className="nmatrix__row" role="row">
              <span className="nmatrix__ev" role="cell"><b>{ev.title}</b><small>{ev.hint}</small></span>
              {CHANNELS.map((c) => (
                <span key={c.id} role="cell" className={`nmatrix__cell ${c.id === 'tg' && !tg ? 'is-off' : ''}`}>
                  <small className="nmatrix__mlabel">{c.label}</small>
                  <Toggle checked={matrix[ev.id][c.id] && (c.id !== 'tg' || tg)} disabled={c.id === 'tg' && !tg} onChange={(v) => { if (c.id === 'tg' && !tg) return; flip(ev.id, c.id, v) }} label={`${ev.title}: ${c.label}`} />
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className={`tg-card ${tg ? '' : 'is-off'}`}>
        <span className="tg-card__icon"><Send size={20} /></span>
        <div>
          <b>{tg ? `Telegram подключён${tgUsername ? `: ${tgUsername}` : ''}` : 'Telegram не подключён'}</b>
          <p>{tg ? 'Бот @StorageSpacesBot присылает уведомления и коды входа' : 'Подключите бота @StorageSpacesBot, чтобы получать уведомления в Telegram'}</p>
        </div>
        <button className={`btn btn--sm ${tg ? 'btn--outline' : 'btn--primary'}`} onClick={() => setTg(!tg)}>{tg ? 'Отключить' : 'Подключить'}</button>
      </section>

      <div className="panel__foot panel__foot--page">
        <button className="btn btn--outline" disabled={!dirty || saving} onClick={() => { setMatrix(saved.matrix); setTg(saved.tg) }}>Отменить</button>
        <button className="btn btn--primary" disabled={!dirty || saving} onClick={save}>
          {saving ? <Loader2 size={18} className="spin" /> : <Check size={18} />} Сохранить изменения
        </button>
      </div>
    </>
  )
}

function formatIban(v) {
  const raw = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20)
  return raw.replace(/(.{4})(?=.)/g, '$1 ')
}

function PayoutsTab() {
  const [serverMethods, setServerMethods] = useState([])
  const [serverPayouts, setServerPayouts] = useState([])

  useEffect(() => {
    if (!hasAccessToken()) return
    let active = true
    fetchPayoutMethods().then((m) => { if (active) setServerMethods(m || []) }).catch(() => {})
    fetchOwnerPayouts().then((rows) => { if (active) setServerPayouts(rows || []) }).catch(() => {})
    return () => { active = false }
  }, [])
  const { user, settings, updateSettings } = useStore()
  const toast = useToast()
  const [first, last = ''] = user.name.split(' ')
  const saved = settings.payouts || {
    method: 'card',
    cards: [{ id: 1, brand: 'K', name: 'Kaspi Gold', last4: '4417', holder: `${first} ${last[0] || ''}.`, exp: '08/29', main: true }],
    iban: '', bank: '', bin: '', recipient: `${last} ${first}`.trim(),
  }
  const [p, setP] = useState(saved)
  const [adding, setAdding] = useState(false)
  const [card, setCard] = useState({ num: '', exp: '' })
  const [errors, setErrors] = useState({})
  const [bankOpen, setBankOpen] = useState(false)
  const [removing, setRemoving] = useState(null)
  const dirty = JSON.stringify(p) !== JSON.stringify(saved)

  const set = (patch) => { setP((x) => ({ ...x, ...patch })); setErrors({}) }

  const addCard = () => {
    const d = digits(card.num)
    const e = {}
    if (d.length !== 16) e.num = '16 цифр'
    if (!/^\d{2}\s?\/\s?\d{2}$/.test(card.exp)) e.exp = 'ММ/ГГ'
    setErrors(e)
    if (Object.keys(e).length) return
    const brand = d.startsWith('440043') ? 'K' : d.startsWith('4') ? 'V' : 'M'
    const name = { K: 'Kaspi Gold', V: 'Visa', M: 'Mastercard' }[brand]
    set({ cards: [...p.cards, { id: Date.now(), brand, name, last4: d.slice(-4), holder: `${first} ${last[0] || ''}.`, exp: card.exp.replace(/\s/g, ''), main: !p.cards.length }] })
    setCard({ num: '', exp: '' })
    setAdding(false)
  }

  const save = () => {
    const e = {}
    if (p.method === 'card' && !p.cards.length) e.cards = 'Привяжите карту для выплат'
    const ibanFilled = p.iban || p.bank || p.bin
    if (p.method === 'iban' || ibanFilled) {
      if (!/^KZ\d{2}[A-Z0-9]{16}$/.test(p.iban.replace(/\s/g, ''))) e.iban = 'IBAN: KZ и 18 символов'
      if (!p.bank) e.bank = 'Выберите банк'
      if (digits(p.bin).length !== 12) e.bin = '12 цифр'
      if (!p.recipient.trim()) e.recipient = 'Укажите получателя'
    }
    setErrors(e)
    if (Object.keys(e).length) return
    if (hasAccessToken() && (p.method === 'iban' || ibanFilled)) {
      addPayoutMethod({
        iban: p.iban.replace(/\s+/g, ''),
        bankName: p.bank,
        recipientName: p.recipient,
        isDefault: true,
      })
        .then((created) => {
          setServerMethods((all) => [created, ...all.map((x) => ({ ...x, isDefault: false }))])
          updateSettings({ payouts: p })
          toast('Реквизиты сохранены на сервере')
        })
        .catch((err) => toast(err?.message || 'Не удалось сохранить IBAN'))
      return
    }
    updateSettings({ payouts: p })
    toast('Реквизиты сохранены')
  }

  return (
    <>
      <div className="info-banner">
        <Info size={19} />
        <div>
          <b>Раздел для владельцев</b>
          <p>Сюда поступают средства от арендаторов за вычетом комиссии платформы. Данные хранятся в зашифрованном виде и не видны другим пользователям.</p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="panel">
          <h2>Способ получения выплат</h2>
          <div className="payout-methods" role="radiogroup">
            {[
              { id: 'card', Icon: CreditCard, title: 'Банковская карта', hint: 'Зачисление в течение 1 рабочего дня' },
              { id: 'iban', Icon: Landmark, title: 'Расчётный счёт (IBAN)', hint: 'Для ИП и юрлиц · 1–2 рабочих дня' },
            ].map((m) => (
              <label key={m.id} className={`pmethod ${p.method === m.id ? 'is-on' : ''}`}>
                <input type="radio" name="payout" checked={p.method === m.id} onChange={() => set({ method: m.id })} />
                <span className="radio__dot" aria-hidden="true" />
                <span className="pmethod__icon"><m.Icon size={19} /></span>
                <span><b>{m.title}</b><small>{m.hint}</small></span>
              </label>
            ))}
          </div>

          <h3 className="panel__h3">Привязанные карты</h3>
          {p.cards.length === 0 && <p className="mcard__muted">Карт пока нет</p>}
          <ul className="bank-cards">
            {p.cards.map((c) => (
              <li key={c.id}>
                <Logo l={c.brand} />
                <span>
                  <b>{c.name} •••• {c.last4} {c.main ? <span className="main-pill">Основная</span> : (
                    <button className="link-blue link-blue--sm" onClick={() => set({ cards: p.cards.map((x) => ({ ...x, main: x.id === c.id })) })}>Сделать основной</button>
                  )}</b>
                  <small>{c.holder} · действует до {c.exp}</small>
                </span>
                <button className="icon-btn" aria-label={`Удалить карту ${c.last4}`} onClick={() => setRemoving(c)}><Trash2 size={17} /></button>
              </li>
            ))}
          </ul>
          {errors.cards && <small className="ffield__error">{errors.cards}</small>}
          {adding ? (
            <div className="add-card">
              <Field label="Номер карты" error={errors.num}><span className={`input ${errors.num ? 'is-error' : ''}`}><CreditCard size={18} /><input value={card.num} inputMode="numeric" placeholder="0000 0000 0000 0000" onChange={(e) => setCard({ ...card, num: digits(e.target.value).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ') })} /></span></Field>
              <Field label="Срок" error={errors.exp}><span className={`input ${errors.exp ? 'is-error' : ''}`}><input value={card.exp} inputMode="numeric" placeholder="ММ / ГГ" onChange={(e) => { const d = digits(e.target.value).slice(0, 4); setCard({ ...card, exp: d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d }) }} /></span></Field>
              <div className="add-card__actions">
                <button className="btn btn--outline btn--sm" onClick={() => { setAdding(false); setErrors({}) }}>Отмена</button>
                <button className="btn btn--primary btn--sm" onClick={addCard}>Привязать</button>
              </div>
            </div>
          ) : (
            <button className="btn btn--soft btn--sm" onClick={() => setAdding(true)}><Plus size={17} /> Привязать другую карту</button>
          )}
        </section>

        <section className="panel">
          <h2>Добавить счёт IBAN</h2>
          <p className="panel__sub">Заполните, если хотите получать выплаты на расчётный счёт</p>
          <div className="form-grid">
            <Field label="IBAN" error={errors.iban}><span className={`input ${errors.iban ? 'is-error' : ''}`}><Landmark size={18} /><input value={p.iban} onChange={(e) => set({ iban: formatIban(e.target.value) })} placeholder="KZ00 0000 0000 0000 0000" /></span></Field>
            <div className="form-grid form-grid--2">
              <Field label="Банк" error={errors.bank}>
                <span className="select-wrap">
                  <button type="button" className={`input input--btn ${errors.bank ? 'is-error' : ''}`} onClick={() => setBankOpen(!bankOpen)} aria-expanded={bankOpen}><span className={p.bank ? '' : 'is-placeholder'}>{p.bank || 'Выберите банк'}</span> <ChevronDown size={17} /></button>
                  {bankOpen && (
                    <ul className="pop pop--select" role="listbox">
                      {BANKS.map((b) => <li key={b}><button type="button" role="option" aria-selected={b === p.bank} onClick={() => { set({ bank: b }); setBankOpen(false) }}>{b} {b === p.bank && <Check size={15} />}</button></li>)}
                    </ul>
                  )}
                </span>
              </Field>
              <Field label="ИИН / БИН" error={errors.bin}><span className={`input ${errors.bin ? 'is-error' : ''}`}><input value={p.bin} inputMode="numeric" placeholder="000000000000" onChange={(e) => set({ bin: digits(e.target.value).slice(0, 12) })} /></span></Field>
            </div>
            <Field label="Получатель (ФИО или название ИП)" error={errors.recipient}><span className={`input ${errors.recipient ? 'is-error' : ''}`}><input value={p.recipient} onChange={(e) => set({ recipient: e.target.value })} /></span></Field>
          </div>
{serverMethods.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <h3 className="panel__h3">Сохранённые IBAN-счета</h3>
              <ul className="bank-cards">
                {serverMethods.map((m) => (
                  <li key={m.id}>
                    <Landmark size={18} />
                    <span>
                      <b>{m.bankName} · {m.iban} {m.isDefault ? <span className="main-pill">Основной</span> : (
                        <button type="button" className="link-blue link-blue--sm" onClick={() => {
                          setDefaultPayoutMethod(m.id).then(() => {
                            setServerMethods((all) => all.map((x) => ({ ...x, isDefault: x.id === m.id })))
                            toast('Основной счёт обновлён')
                          }).catch(() => toast('Ошибка обновления'))
                        }}>Сделать основным</button>
                      )}</b>
                      <small>{m.recipientName}</small>
                    </span>
                    <button type="button" className="icon-btn" aria-label="Удалить IBAN" onClick={() => {
                      deletePayoutMethod(m.id).then(() => {
                        setServerMethods((all) => all.filter((x) => x.id !== m.id))
                        toast('Счёт удалён')
                      }).catch(() => toast('Ошибка удаления'))
                    }}><Trash2 size={17} /></button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {serverPayouts.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <h3 className="panel__h3">История удержаний и выплат</h3>
              <ul className="bank-cards">
                {serverPayouts.map((po) => (
                  <li key={po.id}>
                    <Wallet size={18} />
                    <span>
                      <b>{po.netAmount} ₸ · {po.status === 'PAID_OUT' ? 'Выплачено' : 'Удержано до заселения'}</b>
                      <small>Аренда #{String(po.rentalId).slice(0, 8)}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="panel__foot">
            <button className="btn btn--outline" disabled={!dirty} onClick={() => { setP(saved); setErrors({}) }}>Отменить</button>
            <button className="btn btn--primary" disabled={!dirty} onClick={save}><Check size={18} /> Сохранить изменения</button>
          </div>
        </section>
      </div>

      <ConfirmModal
        open={!!removing}
        title="Отвязать карту?"
        text={removing ? `${removing.name} •••• ${removing.last4} больше не будет использоваться для выплат.` : ''}
        confirmLabel="Отвязать"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const rest = p.cards.filter((c) => c.id !== removing.id)
          if (removing.main && rest.length) rest[0] = { ...rest[0], main: true }
          set({ cards: rest })
          setRemoving(null)
        }}
      />
    </>
  )
}

export default function SettingsPage() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const tab = useMemo(() => (TABS.some((tb) => tb.id === params.get('tab')) ? params.get('tab') : 'personal'), [params])

  return (
    <ProfileShell>
      <div className="profile__head">
        <div>
          <h1>{t('nav.settings')}</h1>
          <p>{t('settings.personal')} · {t('settings.security')} · {t('settings.notifications')}</p>
        </div>
      </div>
      <div className="ptabs" role="tablist">
        {TABS.map((tb) => (
          <button key={tb.id} role="tab" aria-selected={tab === tb.id} className={tab === tb.id ? 'is-active' : ''} onClick={() => setParams({ tab: tb.id }, { replace: true })}>
            <tb.Icon size={18} /> {t(tb.labelKey)}
          </button>
        ))}
      </div>
      {tab === 'personal' && <PersonalTab />}
      {tab === 'security' && <SecurityTab />}
      {tab === 'notifications' && <NotificationsTab />}
      {tab === 'payouts' && <PayoutsTab />}
    </ProfileShell>
  )
}
