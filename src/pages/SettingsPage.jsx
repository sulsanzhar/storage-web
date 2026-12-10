import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, Bell, Camera, Check, ChevronDown, CreditCard, Eye, EyeOff, Info, Landmark, Lock, LogOut, Mail, MapPin,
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
import { fmtDate, rentalStatus } from './rentalData'

const TABS = [
  { id: 'personal', label: 'Личные данные', Icon: User },
  { id: 'security', label: 'Безопасность', Icon: Lock },
  { id: 'notifications', label: 'Уведомления', Icon: Bell },
  { id: 'payouts', label: 'Реквизиты для выплат', Icon: Wallet },
]

const CITIES = ['Алматы', 'Астана', 'Шымкент', 'Караганда', 'Актобе', 'Атырау', 'Павлодар', 'Усть-Каменогорск']
const BANKS = ['Kaspi Bank', 'Halyk Bank', 'Freedom Bank', 'ForteBank', 'Jusan Bank', 'Bank CenterCredit', 'Bereke Bank']
const digits = (v) => v.replace(/\D/g, '')

function Toggle({ checked, onChange, label }) {
  return (
    <label className="tgl">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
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
  const [first0, last0 = ''] = user.name.split(' ')
  const initial = { first: first0, last: last0, phone: user.phone, email: user.email || 'daniyar.s@mail.kz', city: user.city || 'Алматы' }
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [editPhone, setEditPhone] = useState(false)
  const [cityOpen, setCityOpen] = useState(false)
  const [del, setDel] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  const dirty = JSON.stringify(form) !== JSON.stringify(initial)
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setErrors({}) }

  const uploadPhoto = (file) => {
    if (!file) return
    if (!/image\/(jpeg|png)/.test(file.type)) return toast('Нужен файл JPG или PNG')
    if (file.size > 5 * 1024 * 1024) return toast('Фото больше 5 МБ')
    const reader = new FileReader()
    reader.onload = () => { updateUser({ photo: reader.result }); toast('Фото профиля обновлено') }
    reader.readAsDataURL(file)
  }

  const save = () => {
    const e = {}
    if (!form.first.trim()) e.first = 'Укажите имя'
    if (!form.last.trim()) e.last = 'Укажите фамилию'
    if (digits(form.phone).length < 11) e.phone = 'Введите номер полностью'
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Проверьте email'
    setErrors(e)
    if (Object.keys(e).length) return
    updateUser({ name: `${form.first.trim()} ${form.last.trim()}`, phone: form.phone, email: form.email, city: form.city })
    setEditPhone(false)
    toast('Изменения сохранены')
  }

  const active = rentals.filter((r) => rentalStatus(r) !== 'done')
  const lastEnd = active.map((r) => r.end).sort().at(-1)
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
            <button className="btn btn--outline btn--sm" disabled={!user.photo} onClick={() => { updateUser({ photo: null }); toast('Фото удалено') }}>Удалить</button>
          </div>
          <p>JPG или PNG, до 5 МБ. Фото видят владельцы и арендаторы в чате.</p>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => { uploadPhoto(e.target.files[0]); e.target.value = '' }} />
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
                <input value={form.phone} readOnly={!editPhone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" />
                {!editPhone && form.phone === user.phone && <span className="sms-ok"><Check size={12} strokeWidth={3} /> Подтверждён по SMS</span>}
                {editPhone && <span className="sms-pending">Подтвердим по SMS после сохранения</span>}
                <button type="button" className="link-blue" onClick={() => setEditPhone(!editPhone)}>{editPhone ? 'Отмена' : 'Изменить'}</button>
              </span>
            </Field>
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
            <button className="btn btn--outline" disabled={!dirty} onClick={() => { setForm(initial); setErrors({}); setEditPhone(false) }}>Отменить</button>
            <button className="btn btn--primary" disabled={!dirty} onClick={save}><Check size={18} /> Сохранить изменения</button>
          </div>
        </section>
      </div>

      <section className="danger">
        <span className="danger__icon"><AlertTriangle size={22} /></span>
        <div>
          <b>Danger Zone · Удаление аккаунта</b>
          <p>Аккаунт, объявления, история аренд и переписка будут удалены безвозвратно. Активные аренды нужно завершить заранее.</p>
        </div>
        <button className="btn btn--danger-solid" onClick={() => { setConfirmText(''); setDel(true) }}><Trash2 size={17} /> Удалить аккаунт</button>
      </section>

      <ConfirmModal
        open={del}
        icon={<AlertTriangle size={22} />}
        title="Удалить аккаунт?"
        text="Действие необратимо. Будут удалены:"
        confirmLabel="Удалить навсегда"
        disabled={confirmText.trim().toUpperCase() !== 'УДАЛИТЬ' || active.length > 0}
        onCancel={() => setDel(false)}
        onConfirm={deleteAccount}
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
              <b>У вас {active.length} {active.length === 1 ? 'активная аренда' : 'активные аренды'} до {fmtDate(lastEnd)}</b>
              <small>Удаление станет доступно после её завершения.</small>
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

const SESSIONS = [
  { id: 1, Icon: Monitor, name: 'MacBook Pro', meta: 'Chrome 129 · Алматы · вход 09.10.2026, 14:02', current: true },
  { id: 2, Icon: Smartphone, name: 'iPhone 15', meta: 'Safari · iOS 18 · Алматы · 08.10.2026, 21:47' },
  { id: 3, Icon: Monitor, name: 'Windows ПК', meta: 'Edge 128 · Астана · 02.10.2026, 10:15' },
]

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
  const [sessions, setSessions] = useState(SESSIONS)
  const st = strength(pw.next)
  const mismatch = pw.repeat && pw.repeat !== pw.next

  const submit = (e) => {
    e.preventDefault()
    if (!pw.current) return setError('Введите текущий пароль')
    if (pw.next.length < 8) return setError('Новый пароль — минимум 8 символов')
    if (pw.next === pw.current) return setError('Новый пароль совпадает с текущим')
    if (mismatch || !pw.repeat) return setError('Пароли не совпадают')
    setError('')
    setPw({ current: '', next: '', repeat: '' })
    toast('Пароль обновлён')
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
        <button type="submit" className="btn btn--primary btn--block">Обновить пароль</button>
      </form>

      <section className="panel">
        <div className="panel__title panel__title--top">
          <div>
            <h2>Активные сессии</h2>
            <p className="panel__sub">Если не узнаёте устройство — завершите сессию и смените пароль</p>
          </div>
          <span className="soft-pill">{sessions.length} {sessions.length === 1 ? 'устройство' : sessions.length < 5 ? 'устройства' : 'устройств'}</span>
        </div>
        <ul className="sessions">
          {sessions.map((s) => (
            <li key={s.id}>
              <span className="sessions__icon"><s.Icon size={19} /></span>
              <span className="sessions__info">
                <b>{s.name} {s.current && <span className="here">Это устройство</span>}</b>
                <small>{s.meta}</small>
              </span>
              {s.current ? <span className="sessions__now">Активна сейчас</span> : (
                <button className="sessions__end" onClick={() => { setSessions((l) => l.filter((x) => x.id !== s.id)); toast(`Сессия «${s.name}» завершена`) }}>Завершить</button>
              )}
            </li>
          ))}
        </ul>
        <button className="btn btn--danger btn--sm" disabled={!others.length} onClick={() => { setSessions((l) => l.filter((x) => x.current)); toast('Все другие сессии завершены') }}>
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
  const [tg, setTg] = useState(settings.telegram ?? true)
  const saved = { matrix: settings.matrix || DEFAULT_MATRIX, tg: settings.telegram ?? true }
  const dirty = JSON.stringify({ matrix, tg }) !== JSON.stringify(saved)

  const flip = (ev, ch, v) => setMatrix((m) => ({ ...m, [ev]: { ...m[ev], [ch]: v } }))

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
                  <Toggle checked={matrix[ev.id][c.id] && (c.id !== 'tg' || tg)} onChange={(v) => { if (c.id === 'tg' && !tg) return; flip(ev.id, c.id, v) }} label={`${ev.title}: ${c.label}`} />
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className={`tg-card ${tg ? '' : 'is-off'}`}>
        <span className="tg-card__icon"><Send size={20} /></span>
        <div>
          <b>{tg ? 'Telegram подключён: @daniyar_s' : 'Telegram не подключён'}</b>
          <p>{tg ? 'Бот @StorageSpacesBot присылает уведомления и коды входа' : 'Подключите бота @StorageSpacesBot, чтобы получать уведомления в Telegram'}</p>
        </div>
        <button className={`btn btn--sm ${tg ? 'btn--outline' : 'btn--primary'}`} onClick={() => setTg(!tg)}>{tg ? 'Отключить' : 'Подключить'}</button>
      </section>

      <div className="panel__foot panel__foot--page">
        <button className="btn btn--outline" disabled={!dirty} onClick={() => { setMatrix(saved.matrix); setTg(saved.tg) }}>Отменить</button>
        <button className="btn btn--primary" disabled={!dirty} onClick={() => { updateSettings({ matrix, telegram: tg }); toast('Настройки уведомлений сохранены') }}><Check size={18} /> Сохранить изменения</button>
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
  const [params, setParams] = useSearchParams()
  const tab = useMemo(() => (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'personal'), [params])

  return (
    <ProfileShell>
      <div className="profile__head">
        <div>
          <h1>Настройки</h1>
          <p>Профиль, безопасность, уведомления и реквизиты для выплат</p>
        </div>
      </div>
      <div className="ptabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-active' : ''} onClick={() => setParams({ tab: t.id }, { replace: true })}>
            <t.Icon size={18} /> {t.label}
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
