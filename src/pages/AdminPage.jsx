import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Ban, Building2, Check, CheckCircle2, Eye, KeyRound, Loader2, Lock, LogOut, Mail, Monitor, Pencil, Phone,
  RefreshCw, Search, ShieldAlert, ShieldCheck, Smartphone, Sparkles, Trash2, Upload, Users, X,
} from 'lucide-react'
import Avatar from '../components/Avatar'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'
import { loginByEmail, loginByPhone, logoutSession, toE164 } from '../api/auth'
import {
  deleteAdminListing,
  deleteAdminUser,
  deleteAdminUserAvatar,
  fetchAdminListings,
  fetchAdminStats,
  fetchAdminUser,
  fetchAdminUsers,
  retrainPriceModel,
  revokeAllAdminUserSessions,
  revokeAdminUserSession,
  updateAdminListing,
  updateAdminUser,
  uploadAdminUserAvatar,
} from '../api/admin'
import { formatPrice } from '../app/spaceFit'
import { CODE_TO_RU_TYPE } from '../search/mappers'

const CITIES = ['Almaty', 'Astana', 'Shymkent', 'Алматы', 'Астана', 'Шымкент', 'Караганда', 'Актобе']

const ROLE_LABELS = {
  USER: { label: 'Пользователь', cls: 'gray' },
  MODERATOR: { label: 'Модератор', cls: 'amber' },
  SUPPORT: { label: 'Поддержка', cls: 'blue' },
  ADMIN: { label: 'Администратор', cls: 'green' },
}

const USER_STATUS_LABELS = {
  ACTIVE: { label: 'Активен', cls: 'green' },
  BLOCKED: { label: 'Заблокирован', cls: 'red' },
}

const LISTING_STATUS_LABELS = {
  PUBLISHED: { label: 'Опубликовано', cls: 'green' },
  MODERATION: { label: 'На модерации', cls: 'amber' },
  DRAFT: { label: 'Черновик', cls: 'gray' },
  HIDDEN: { label: 'Скрыто', cls: 'gray' },
  REJECTED: { label: 'Отклонено', cls: 'red' },
}

function fmtDateTime(dt) {
  if (!dt) return '—'
  const d = new Date(dt)
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function AdminLoginScreen({ currentUser, onAdminLogin, onLogout }) {
  const [login, setLogin] = useState('+7 700 999 00 00')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    const raw = login.trim()
    if (!raw) return setError('Введите телефон или email администратора')
    if (password.length < 6) return setError('Введите пароль')
    setError('')
    setBusy(true)
    try {
      const authed = raw.includes('@')
        ? await loginByEmail({ email: raw, password })
        : await loginByPhone({ phone: toE164(raw) || raw, password })

      if (authed?.systemRole !== 'ADMIN') {
        await logoutSession(false)
        onAdminLogin(null)
        setError('Доступ в админ-панель разрешён только пользователям с ролью ADMIN')
        return
      }
      onAdminLogin(authed)
    } catch (err) {
      setError(err.message || 'Неверный логин или пароль')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-auth">
      <div className="admin-auth__card">
        <span className="admin-auth__badge">
          <ShieldCheck size={16} /> Admin Portal · Storage Spaces
        </span>
        <h1>Вход в админ-панель</h1>
        <p className="admin-auth__sub">
          Управление пользователями, ролями, активными сессиями, аватарами и объявлениями платформы.
        </p>

        {currentUser && currentUser.systemRole !== 'ADMIN' && (
          <div className="admin-auth__warn">
            Вы сейчас вошли как <b>{currentUser.name}</b> ({currentUser.systemRole}). Войдите под учётной записью администратора, чтобы открыть <code>/admin</code>.
          </div>
        )}

        <form className="admin-auth__form" onSubmit={submit} noValidate>
          <label className="ffield">
            <span className="ffield__label">Телефон или Email администратора</span>
            <span className="input">
              {login.includes('@') ? <Mail size={17} /> : <Phone size={17} />}
              <input
                value={login}
                onChange={(e) => {
                  setLogin(e.target.value)
                  setError('')
                }}
                placeholder="+7 700 999 00 00 или admin@storage.local"
                autoComplete="username"
              />
            </span>
          </label>

          <label className="ffield">
            <span className="ffield__label">Пароль</span>
            <span className="input">
              <Lock size={17} />
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setError('')
                }}
                placeholder="Введите пароль"
                autoComplete="current-password"
              />
            </span>
          </label>

          {error && <p className="auth__error" role="alert">{error}</p>}

          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy ? <><Loader2 size={18} className="spin" /> Входим…</> : 'Войти в админ-панель'}
          </button>
        </form>

        <div className="admin-auth__hint">
          <b>Тестовый аккаунт ADMIN (seed):</b><br />
          Телефон: <code>+7 700 999 00 00</code> · Email: <code>admin@storage.local</code> · Пароль: <code>Password123!</code>
        </div>

        <div className="admin-auth__foot">
          <Link to="/" className="link-blue">← На главную сайта</Link>
          {currentUser && onLogout && (
            <button type="button" className="link-blue" onClick={() => onLogout({ all: false })}>
              Выйти из текущего аккаунта
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function EditUserModal({ userId, currentAdminId, onClose, onSaved }) {
  const toast = useToast()
  const fileRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [detail, setDetail] = useState(null)
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    phoneVerified: false,
    city: 'Almaty',
    role: 'USER',
    status: 'ACTIVE',
    newPassword: '',
  })
  const [confirmDelete, setConfirmDelete] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchAdminUser(userId)
      setDetail(data)
      setForm({
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        email: data.email || '',
        phone: data.phone || '',
        phoneVerified: Boolean(data.phoneVerified),
        city: data.city || 'Almaty',
        role: data.role || 'USER',
        status: data.status || 'ACTIVE',
        newPassword: '',
      })
    } catch (err) {
      toast(err.message || 'Не удалось загрузить пользователя')
      onClose()
    } finally {
      setLoading(false)
    }
  }, [userId, toast, onClose])

  useEffect(() => {
    void load()
  }, [load])

  const isSelf = detail?.id === currentAdminId

  const handleSave = async (e) => {
    e.preventDefault()
    if (!form.firstName.trim() || !form.lastName.trim()) {
      return toast('Укажите имя и фамилию')
    }
    if (!form.email.trim()) return toast('Укажите email')
    if (form.newPassword && form.newPassword.length < 8) {
      return toast('Новый пароль должен быть минимум 8 символов')
    }

    const phoneVal = form.phone.trim() ? toE164(form.phone) || form.phone.trim() : null

    setSaving(true)
    try {
      const updated = await updateAdminUser(userId, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: phoneVal,
        phoneVerified: form.phoneVerified,
        city: form.city,
        role: form.role,
        status: form.status,
        ...(form.newPassword ? { newPassword: form.newPassword } : {}),
      })
      setDetail(updated)
      setForm((f) => ({ ...f, newPassword: '' }))
      toast('Данные пользователя обновлены')
      onSaved()
    } catch (err) {
      toast(err.message || 'Не удалось сохранить изменения')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarUpload = async (file) => {
    if (!file) return
    if (!/image\/(jpeg|png)/.test(file.type)) return toast('Нужен файл JPG или PNG')
    try {
      const updated = await uploadAdminUserAvatar(userId, file)
      setDetail(updated)
      toast('Аватар пользователя обновлён')
      onSaved()
    } catch (err) {
      toast(err.message || 'Не удалось загрузить аватар')
    }
  }

  const handleAvatarDelete = async () => {
    try {
      const updated = await deleteAdminUserAvatar(userId)
      setDetail(updated)
      toast('Аватар удалён')
      onSaved()
    } catch (err) {
      toast(err.message || 'Не удалось удалить аватар')
    }
  }

  const handleRevokeSession = async (sessionId) => {
    try {
      await revokeAdminUserSession(userId, sessionId)
      toast('Сессия отключена')
      await load()
      onSaved()
    } catch (err) {
      toast(err.message || 'Не удалось отключить сессию')
    }
  }

  const handleRevokeAll = async () => {
    try {
      await revokeAllAdminUserSessions(userId)
      toast('Все активные сессии пользователя отключены')
      await load()
      onSaved()
    } catch (err) {
      toast(err.message || 'Не удалось отключить сессии')
    }
  }

  const handleDeleteUser = async () => {
    try {
      await deleteAdminUser(userId)
      toast('Пользователь удалён')
      onSaved()
      onClose()
    } catch (err) {
      toast(err.message || 'Не удалось удалить пользователя')
    }
  }

  return (
    <Modal open onClose={onClose} labelledBy="admin-user-edit-title" className="admin-modal">
      <div className="admin-modal__head">
        <div>
          <h2 id="admin-user-edit-title">
            {detail ? `Редактирование: ${detail.firstName} ${detail.lastName}` : 'Загрузка профиля…'}
          </h2>
          {detail && <p>ID: <code>{detail.id}</code> · Создан: {fmtDateTime(detail.createdAt)}</p>}
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      </div>

      {loading || !detail ? (
        <div style={{ padding: 36, textAlign: 'center' }}>
          <Loader2 size={26} className="spin text-blue" />
        </div>
      ) : (
        <>
          <div className="admin-modal__section" style={{ borderTop: 0, marginTop: 14, paddingTop: 0 }}>
            <h3>Аватар пользователя</h3>
            <div className="admin-avatar-row">
              <Avatar name={`${detail.firstName} ${detail.lastName}`} photo={detail.avatarUrl} className="avatar--xl" />
              <div className="admin-row-actions">
                <button type="button" className="btn btn--soft btn--sm" onClick={() => fileRef.current?.click()}>
                  <Upload size={15} /> Загрузить JPG/PNG
                </button>
                <button type="button" className="btn btn--outline btn--sm" disabled={!detail.avatarUrl} onClick={handleAvatarDelete}>
                  <Trash2 size={15} /> Удалить аватар
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  hidden
                  onChange={(e) => {
                    void handleAvatarUpload(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </div>
            </div>
          </div>

          <form onSubmit={handleSave} className="admin-modal__section">
            <h3>Основные данные и права</h3>
            <div className="form-grid form-grid--2">
              <label className="ffield">
                <span className="ffield__label">Имя</span>
                <span className="input"><input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></span>
              </label>
              <label className="ffield">
                <span className="ffield__label">Фамилия</span>
                <span className="input"><input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></span>
              </label>
              <label className="ffield">
                <span className="ffield__label">Email</span>
                <span className="input"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></span>
              </label>
              <label className="ffield">
                <span className="ffield__label">Телефон (+7...)</span>
                <span className="input"><input value={form.phone} placeholder="+77010000000" onChange={(e) => setForm({ ...form, phone: e.target.value })} /></span>
              </label>
              <label className="ffield">
                <span className="ffield__label">Город</span>
                <select className="admin-select" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}>
                  {!CITIES.includes(form.city) && <option value={form.city}>{form.city}</option>}
                  {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="ffield">
                <span className="ffield__label">Роль</span>
                <select className="admin-select" value={form.role} disabled={isSelf} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="USER">USER (Пользователь)</option>
                  <option value="MODERATOR">MODERATOR (Модератор)</option>
                  <option value="SUPPORT">SUPPORT (Поддержка)</option>
                  <option value="ADMIN">ADMIN (Администратор)</option>
                </select>
              </label>
              <label className="ffield">
                <span className="ffield__label">Статус учётной записи</span>
                <select className="admin-select" value={form.status} disabled={isSelf} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="ACTIVE">ACTIVE (Активен)</option>
                  <option value="BLOCKED">BLOCKED (Заблокирован)</option>
                </select>
              </label>
              <label className="ffield">
                <span className="ffield__label">Сбросить пароль (опционально)</span>
                <span className="input">
                  <KeyRound size={16} />
                  <input type="password" value={form.newPassword} placeholder="Мин. 8 символов" onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />
                </span>
              </label>
            </div>

            <div className="admin-checks" style={{ marginTop: 12 }}>
              <label className="admin-check">
                <input type="checkbox" checked={form.phoneVerified} onChange={(e) => setForm({ ...form, phoneVerified: e.target.checked })} />
                Телефон подтверждён по SMS
              </label>
            </div>
            {isSelf && (
              <p className="admin-muted" style={{ marginTop: 8 }}>
                * Нельзя заблокировать или снять роль ADMIN со своей текущей учётной записи.
              </p>
            )}

            <div className="panel__foot" style={{ marginTop: 16 }}>
              <button type="button" className="btn btn--outline" onClick={onClose}>Закрыть</button>
              <button type="submit" className="btn btn--primary" disabled={saving}>
                {saving ? <Loader2 size={16} className="spin" /> : <Check size={16} />} Сохранить изменения
              </button>
            </div>
          </form>

          <div className="admin-modal__section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10, flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0 }}>Активные сессии ({detail.sessions.length})</h3>
              <button type="button" className="btn btn--danger btn--sm" disabled={!detail.sessions.length} onClick={handleRevokeAll}>
                <LogOut size={15} /> Отключить все сессии
              </button>
            </div>
            {detail.sessions.length === 0 ? (
              <p className="admin-muted">Нет активных сессий</p>
            ) : (
              <ul className="sessions">
                {detail.sessions.map((s) => {
                  const DevIcon = s.deviceType === 'mobile' ? Smartphone : Monitor
                  return (
                    <li key={s.id}>
                      <span className="sessions__icon"><DevIcon size={18} /></span>
                      <span className="sessions__info">
                        <b>{s.deviceName}</b>
                        <small>{[s.browser, s.ipAddress, fmtDateTime(s.lastActiveAt || s.createdAt)].filter(Boolean).join(' · ')}</small>
                      </span>
                      <button type="button" className="sessions__end" onClick={() => handleRevokeSession(s.id)}>Отключить</button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {!isSelf && (
            <div className="admin-modal__section">
              <h3 style={{ color: '#b91c1c' }}>Удаление учётной записи</h3>
              {!confirmDelete ? (
                <button type="button" className="btn btn--danger btn--sm" onClick={() => setConfirmDelete(true)}>
                  <Trash2 size={15} /> Удалить пользователя
                </button>
              ) : (
                <div className="admin-row-actions">
                  <span style={{ fontSize: 13.5, color: '#b91c1c', fontWeight: 600 }}>Точно удалить без возможности входа?</span>
                  <button type="button" className="btn btn--danger-solid btn--sm" onClick={handleDeleteUser}>Да, удалить</button>
                  <button type="button" className="btn btn--outline btn--sm" onClick={() => setConfirmDelete(false)}>Отмена</button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </Modal>
  )
}

function EditListingModal({ listing, onClose, onSaved }) {
  const toast = useToast()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    title: listing.title || '',
    description: listing.description || '',
    priceMonthly: String(listing.priceMonthly ?? ''),
    area: String(listing.area ?? ''),
    city: listing.city || 'Almaty',
    district: listing.district || 'medeu',
    address: listing.address || '',
    status: listing.status || 'PUBLISHED',
    verified: Boolean(listing.verified),
    instantBooking: Boolean(listing.instantBooking),
  })

  const submit = async (e) => {
    e.preventDefault()
    if (form.title.trim().length < 2) return toast('Название минимум 2 символа')
    setSaving(true)
    try {
      await updateAdminListing(listing.id, {
        title: form.title.trim(),
        description: form.description.trim(),
        priceMonthly: Number(form.priceMonthly),
        area: Number(form.area),
        city: form.city.trim(),
        district: form.district.trim(),
        address: form.address.trim(),
        status: form.status,
        verified: form.verified,
        instantBooking: form.instantBooking,
      })
      toast('Объявление обновлено')
      onSaved()
      onClose()
    } catch (err) {
      toast(err.message || 'Не удалось обновить объявление')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} labelledBy="admin-listing-edit-title" className="admin-modal">
      <div className="admin-modal__head">
        <div>
          <h2 id="admin-listing-edit-title">Объявление: {listing.title || 'Без названия'}</h2>
          <p>ID: <code>{listing.id}</code> · Владелец: {listing.ownerName} ({listing.ownerPhone || listing.ownerEmail || '—'})</p>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      </div>

      <form onSubmit={submit} className="admin-modal__section" style={{ borderTop: 0, marginTop: 14, paddingTop: 0 }}>
        <div className="form-grid form-grid--2">
          <label className="ffield">
            <span className="ffield__label">Название</span>
            <span className="input"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></span>
          </label>
          <label className="ffield">
            <span className="ffield__label">Статус</span>
            <select className="admin-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="PUBLISHED">PUBLISHED (Опубликовано)</option>
              <option value="MODERATION">MODERATION (На модерации)</option>
              <option value="DRAFT">DRAFT (Черновик)</option>
              <option value="HIDDEN">HIDDEN (Скрыто)</option>
              <option value="REJECTED">REJECTED (Отклонено)</option>
            </select>
          </label>
          <label className="ffield">
            <span className="ffield__label">Цена в месяц (₸)</span>
            <span className="input"><input type="number" min="1000" value={form.priceMonthly} onChange={(e) => setForm({ ...form, priceMonthly: e.target.value })} /></span>
          </label>
          <label className="ffield">
            <span className="ffield__label">Площадь (м²)</span>
            <span className="input"><input type="number" step="0.5" min="0.5" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} /></span>
          </label>
          <label className="ffield">
            <span className="ffield__label">Город</span>
            <span className="input"><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></span>
          </label>
          <label className="ffield">
            <span className="ffield__label">Район (код)</span>
            <span className="input"><input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} /></span>
          </label>
        </div>

        <label className="ffield" style={{ marginTop: 12 }}>
          <span className="ffield__label">Адрес</span>
          <span className="input"><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></span>
        </label>

        <label className="ffield" style={{ marginTop: 12 }}>
          <span className="ffield__label">Описание</span>
          <textarea className="admin-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>

        <div className="admin-checks" style={{ marginTop: 12 }}>
          <label className="admin-check">
            <input type="checkbox" checked={form.verified} onChange={(e) => setForm({ ...form, verified: e.target.checked })} />
            Проверенный склад (verified)
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={form.instantBooking} onChange={(e) => setForm({ ...form, instantBooking: e.target.checked })} />
            Мгновенная бронь (instantBooking)
          </label>
        </div>

        <div className="panel__foot" style={{ marginTop: 18 }}>
          <button type="button" className="btn btn--outline" onClick={onClose}>Отмена</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? <Loader2 size={16} className="spin" /> : <Check size={16} />} Сохранить
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function AdminPage({ user, onAdminLogin, onLogout }) {
  const toast = useToast()
  const isAdmin = Boolean(user && user.systemRole === 'ADMIN')

  const [tab, setTab] = useState('users')
  const [stats, setStats] = useState(null)
  const [retraining, setRetraining] = useState(false)

  // Users state
  const [uq, setUq] = useState('')
  const [uRole, setURole] = useState('ALL')
  const [uStatus, setUStatus] = useState('ALL')
  const [uPage, setUPage] = useState(1)
  const [usersData, setUsersData] = useState({ items: [], meta: { total: 0, page: 1, totalPages: 1 } })
  const [uLoading, setULoading] = useState(false)
  const [editingUserId, setEditingUserId] = useState(null)

  // Listings state
  const [lq, setLq] = useState('')
  const [lStatus, setLStatus] = useState('ALL')
  const [lType, setLType] = useState('ALL')
  const [lPage, setLPage] = useState(1)
  const [listingsData, setListingsData] = useState({ items: [], meta: { total: 0, page: 1, totalPages: 1 } })
  const [lLoading, setLLoading] = useState(false)
  const [editingListing, setEditingListing] = useState(null)

  const loadStats = useCallback(async () => {
    if (!isAdmin) return
    try {
      setStats(await fetchAdminStats())
    } catch {
    }
  }, [isAdmin])

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return
    setULoading(true)
    try {
      const res = await fetchAdminUsers({ q: uq.trim(), role: uRole, status: uStatus, page: uPage, limit: 15 })
      setUsersData(res)
    } catch (err) {
      toast(err.message || 'Не удалось загрузить пользователей')
    } finally {
      setULoading(false)
    }
  }, [isAdmin, uq, uRole, uStatus, uPage, toast])

  const loadListings = useCallback(async () => {
    if (!isAdmin) return
    setLLoading(true)
    try {
      const res = await fetchAdminListings({ q: lq.trim(), status: lStatus, type: lType, page: lPage, limit: 15 })
      setListingsData(res)
    } catch (err) {
      toast(err.message || 'Не удалось загрузить объявления')
    } finally {
      setLLoading(false)
    }
  }, [isAdmin, lq, lStatus, lType, lPage, toast])

  useEffect(() => {
    void loadStats()
  }, [loadStats])

  useEffect(() => {
    if (tab === 'users') void loadUsers()
    else void loadListings()
  }, [tab, loadUsers, loadListings])

  if (!isAdmin) {
    return <AdminLoginScreen currentUser={user} onAdminLogin={onAdminLogin} onLogout={onLogout} />
  }

  const quickToggleBlock = async (u) => {
    const nextStatus = u.status === 'BLOCKED' ? 'ACTIVE' : 'BLOCKED'
    try {
      await updateAdminUser(u.id, { status: nextStatus })
      toast(nextStatus === 'BLOCKED' ? `Пользователь ${u.firstName} заблокирован` : `Пользователь ${u.firstName} разблокирован`)
      await Promise.all([loadUsers(), loadStats()])
    } catch (err) {
      toast(err.message || 'Не удалось изменить статус')
    }
  }

  const quickRevokeSessions = async (u) => {
    try {
      await revokeAllAdminUserSessions(u.id)
      toast(`Все сессии пользователя ${u.firstName} отключены`)
      await Promise.all([loadUsers(), loadStats()])
    } catch (err) {
      toast(err.message || 'Не удалось отключить сессии')
    }
  }

  const quickToggleListingStatus = async (l) => {
    const nextStatus = l.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED'
    try {
      await updateAdminListing(l.id, { status: nextStatus })
      toast(nextStatus === 'PUBLISHED' ? `«${l.title}» опубликовано` : `«${l.title}» скрыто`)
      await Promise.all([loadListings(), loadStats()])
    } catch (err) {
      toast(err.message || 'Не удалось обновить статус объявления')
    }
  }

  const quickDeleteListing = async (l) => {
    try {
      await deleteAdminListing(l.id)
      toast(`Объявление «${l.title}» удалено`)
      await Promise.all([loadListings(), loadStats()])
    } catch (err) {
      toast(err.message || 'Не удалось удалить объявление')
    }
  }

  const handleRetrain = async () => {
    setRetraining(true)
    try {
      const res = await retrainPriceModel()
      toast(`ML-модель переобучена (v${res.version}, MAE ${formatPrice(res.mae)} ₸, R² ${res.r2.toFixed(2)})`)
    } catch (err) {
      toast(err.message || 'Не удалось переобучить модель')
    } finally {
      setRetraining(false)
    }
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar__inner">
          <div className="admin-topbar__brand">
            <span className="admin-topbar__logo"><ShieldCheck size={20} /></span>
            <div>
              <strong>Админ-панель Storage Spaces</strong>
              <small>{user.name} · {user.phone || user.email}</small>
            </div>
          </div>

          <div className="admin-topbar__actions">
            <Link to="/" className="btn btn--outline btn--sm">На сайт</Link>
            <Link to="/moderation" className="btn btn--outline btn--sm"><ShieldAlert size={15} /> Модерация</Link>
            <button type="button" className="btn btn--soft btn--sm" disabled={retraining} onClick={handleRetrain}>
              {retraining ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />} Переобучить ML
            </button>
            <button type="button" className="btn btn--outline btn--sm" onClick={() => onLogout({ all: false })}>
              <LogOut size={15} /> Выйти
            </button>
          </div>
        </div>
      </header>

      <main className="admin-wrap">
        {stats && (
          <section className="admin-kpis" aria-label="Статистика платформы">
            <div className="admin-kpi">
              <div className="admin-kpi__top"><span>Пользователи</span><Users size={16} /></div>
              <div className="admin-kpi__val">{stats.users.total}</div>
              <div className="admin-kpi__sub">Активны: {stats.users.active} · Заблок.: {stats.users.blocked}</div>
            </div>
            <div className="admin-kpi">
              <div className="admin-kpi__top"><span>Активные сессии</span><Monitor size={16} /></div>
              <div className="admin-kpi__val">{stats.activeSessions}</div>
              <div className="admin-kpi__sub">Админы: {stats.users.admins} · Модер.: {stats.users.moderators}</div>
            </div>
            <div className="admin-kpi">
              <div className="admin-kpi__top"><span>Объявления</span><Building2 size={16} /></div>
              <div className="admin-kpi__val">{stats.listings.total}</div>
              <div className="admin-kpi__sub">Опубл.: {stats.listings.published} · На модерации: {stats.listings.moderation}</div>
            </div>
            <div className="admin-kpi">
              <div className="admin-kpi__top"><span>Сделки и жалобы</span><CheckCircle2 size={16} /></div>
              <div className="admin-kpi__val">{stats.rentals}</div>
              <div className="admin-kpi__sub">Брони: {stats.bookings} · Жалоб в чате: {stats.openChatReports}</div>
            </div>
          </section>
        )}

        <div className="subtabs" role="tablist">
          <button role="tab" aria-selected={tab === 'users'} className={tab === 'users' ? 'is-active' : ''} onClick={() => setTab('users')}>
            <Users size={16} /> Пользователи {stats ? <span>{stats.users.total}</span> : null}
          </button>
          <button role="tab" aria-selected={tab === 'listings'} className={tab === 'listings' ? 'is-active' : ''} onClick={() => setTab('listings')}>
            <Building2 size={16} /> Объявления {stats ? <span>{stats.listings.total}</span> : null}
          </button>
        </div>

        {tab === 'users' ? (
          <section className="admin-card">
            <div className="admin-toolbar">
              <div className="admin-filters">
                <label className="admin-search">
                  <Search size={16} />
                  <input
                    value={uq}
                    onChange={(e) => { setUq(e.target.value); setUPage(1) }}
                    placeholder="Поиск по ФИО, телефону, email или городу…"
                  />
                </label>
                <select className="admin-select" value={uRole} onChange={(e) => { setURole(e.target.value); setUPage(1) }}>
                  <option value="ALL">Все роли</option>
                  <option value="USER">USER</option>
                  <option value="MODERATOR">MODERATOR</option>
                  <option value="SUPPORT">SUPPORT</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
                <select className="admin-select" value={uStatus} onChange={(e) => { setUStatus(e.target.value); setUPage(1) }}>
                  <option value="ALL">Все статусы</option>
                  <option value="ACTIVE">Активные</option>
                  <option value="BLOCKED">Заблокированные</option>
                </select>
              </div>
              <button type="button" className="btn btn--outline btn--sm" onClick={() => void Promise.all([loadUsers(), loadStats()])}>
                <RefreshCw size={15} /> Обновить
              </button>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Пользователь</th>
                    <th>Телефон и Email</th>
                    <th>Город</th>
                    <th>Роль</th>
                    <th>Статус</th>
                    <th>Сессии / Склады</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {uLoading && usersData.items.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32 }}>Загрузка пользователей…</td></tr>
                  ) : usersData.items.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32 }}>Пользователи не найдены</td></tr>
                  ) : (
                    usersData.items.map((u) => {
                      const roleInfo = ROLE_LABELS[u.role] || { label: u.role, cls: 'gray' }
                      const statusInfo = USER_STATUS_LABELS[u.status] || { label: u.status, cls: 'gray' }
                      const isSelf = u.id === user.id
                      return (
                        <tr key={u.id}>
                          <td>
                            <div className="admin-user-cell">
                              <Avatar name={`${u.firstName} ${u.lastName}`} photo={u.avatarUrl} />
                              <div>
                                <strong>{u.firstName} {u.lastName} {isSelf && <span className="here">Вы</span>}</strong>
                                <small>{u.id.slice(0, 8)} · {fmtDateTime(u.createdAt)}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div>{u.phone || '—'} {u.phoneVerified && <Check size={13} style={{ color: '#16a34a', verticalAlign: 'middle' }} />}</div>
                            <span className="admin-muted">{u.email}</span>
                          </td>
                          <td>{u.city}</td>
                          <td><span className={`admin-pill admin-pill--${roleInfo.cls}`}>{roleInfo.label}</span></td>
                          <td><span className={`admin-pill admin-pill--${statusInfo.cls}`}>{statusInfo.label}</span></td>
                          <td>
                            <span>Сессий: <b>{u.activeSessionsCount}</b></span>
                            <span className="admin-muted">Складов: {u.listingsCount}</span>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button type="button" className="btn btn--soft btn--xs" onClick={() => setEditingUserId(u.id)}>
                                <Pencil size={13} /> Редактировать
                              </button>
                              {!isSelf && (
                                <button type="button" className="btn btn--outline btn--xs" onClick={() => quickToggleBlock(u)}>
                                  <Ban size={13} /> {u.status === 'BLOCKED' ? 'Разблок.' : 'Блок'}
                                </button>
                              )}
                              {u.activeSessionsCount > 0 && !isSelf && (
                                <button type="button" className="btn btn--outline btn--xs" onClick={() => quickRevokeSessions(u)}>
                                  <LogOut size={13} /> Сессии
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="admin-pager">
              <span>Всего: {usersData.meta.total} · Страница {usersData.meta.page} из {Math.max(1, usersData.meta.totalPages)}</span>
              <div className="admin-pager__btns">
                <button type="button" className="btn btn--outline btn--xs" disabled={uPage <= 1} onClick={() => setUPage((p) => p - 1)}>Назад</button>
                <button type="button" className="btn btn--outline btn--xs" disabled={uPage >= usersData.meta.totalPages} onClick={() => setUPage((p) => p + 1)}>Вперёд</button>
              </div>
            </div>
          </section>
        ) : (
          <section className="admin-card">
            <div className="admin-toolbar">
              <div className="admin-filters">
                <label className="admin-search">
                  <Search size={16} />
                  <input
                    value={lq}
                    onChange={(e) => { setLq(e.target.value); setLPage(1) }}
                    placeholder="Поиск по названию, адресу, району или владельцу…"
                  />
                </label>
                <select className="admin-select" value={lStatus} onChange={(e) => { setLStatus(e.target.value); setLPage(1) }}>
                  <option value="ALL">Все статусы</option>
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="MODERATION">MODERATION</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="HIDDEN">HIDDEN</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
                <select className="admin-select" value={lType} onChange={(e) => { setLType(e.target.value); setLPage(1) }}>
                  <option value="ALL">Все типы</option>
                  <option value="GARAGE">Гараж</option>
                  <option value="BOX">Бокс</option>
                  <option value="PANTRY">Кладовая</option>
                  <option value="CONTAINER">Контейнер</option>
                  <option value="ROOM">Комната</option>
                  <option value="BASEMENT">Подвал</option>
                </select>
              </div>
              <button type="button" className="btn btn--outline btn--sm" onClick={() => void Promise.all([loadListings(), loadStats()])}>
                <RefreshCw size={15} /> Обновить
              </button>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Объявление</th>
                    <th>Тип / м²</th>
                    <th>Цена</th>
                    <th>Владелец</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {lLoading && listingsData.items.length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32 }}>Загрузка объявлений…</td></tr>
                  ) : listingsData.items.length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32 }}>Объявления не найдены</td></tr>
                  ) : (
                    listingsData.items.map((l) => {
                      const st = LISTING_STATUS_LABELS[l.status] || { label: l.status, cls: 'gray' }
                      return (
                        <tr key={l.id}>
                          <td>
                            <div className="admin-user-cell">
                              {l.coverUrl ? (
                                <img src={l.coverUrl} alt="" className="admin-listing-thumb" />
                              ) : (
                                <span className="admin-listing-thumb" style={{ display: 'grid', placeItems: 'center' }}><Building2 size={18} /></span>
                              )}
                              <div>
                                <strong>{l.title || 'Без названия'}</strong>
                                <small>{[l.city, l.district, l.address].filter(Boolean).join(', ') || 'Адрес не заполнен'}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div>{CODE_TO_RU_TYPE[l.type] || l.type}</div>
                            <span className="admin-muted">{l.area} м²</span>
                          </td>
                          <td><b>{formatPrice(l.priceMonthly)} ₸</b><span className="admin-muted">/ мес</span></td>
                          <td>
                            <div>{l.ownerName}</div>
                            <span className="admin-muted">{l.ownerPhone || l.ownerEmail || '—'}</span>
                          </td>
                          <td>
                            <span className={`admin-pill admin-pill--${st.cls}`}>{st.label}</span>
                            {l.verified && <span className="admin-muted">✓ Проверен</span>}
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button type="button" className="btn btn--soft btn--xs" onClick={() => setEditingListing(l)}>
                                <Pencil size={13} /> Редакт.
                              </button>
                              <button type="button" className="btn btn--outline btn--xs" onClick={() => quickToggleListingStatus(l)}>
                                {l.status === 'PUBLISHED' ? 'Скрыть' : 'Опубликовать'}
                              </button>
                              <Link to={`/listing/${l.id}`} className="btn btn--outline btn--xs"><Eye size={13} /></Link>
                              <button type="button" className="btn btn--danger btn--xs" onClick={() => quickDeleteListing(l)}><Trash2 size={13} /></button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="admin-pager">
              <span>Всего: {listingsData.meta.total} · Страница {listingsData.meta.page} из {Math.max(1, listingsData.meta.totalPages)}</span>
              <div className="admin-pager__btns">
                <button type="button" className="btn btn--outline btn--xs" disabled={lPage <= 1} onClick={() => setLPage((p) => p - 1)}>Назад</button>
                <button type="button" className="btn btn--outline btn--xs" disabled={lPage >= listingsData.meta.totalPages} onClick={() => setLPage((p) => p + 1)}>Вперёд</button>
              </div>
            </div>
          </section>
        )}
      </main>

      {editingUserId && (
        <EditUserModal
          userId={editingUserId}
          currentAdminId={user.id}
          onClose={() => setEditingUserId(null)}
          onSaved={() => void Promise.all([loadUsers(), loadStats()])}
        />
      )}

      {editingListing && (
        <EditListingModal
          listing={editingListing}
          onClose={() => setEditingListing(null)}
          onSaved={() => void Promise.all([loadListings(), loadStats()])}
        />
      )}
    </div>
  )
}
