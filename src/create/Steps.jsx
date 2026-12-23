import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle, BrainCircuit, Check, ChevronDown, Rotate3d, Clock, Eye, Flame, GripVertical, Hand, Heart, Image as ImageIcon, Info, KeyRound,
  Lock, Mail, MapPin, MessageCircle, Pencil, Phone, Plus, Send, Star, Sun, Trash2, Upload, User, Video,
} from 'lucide-react'
import Icon from '../components/Icon'
import useClickOutside from '../components/useClickOutside'
import { formatPrice } from '../app/spaceFit'
import { Model3DPanel, modelState, QualityBadge, usePhotoQuality } from './Model3D'
import Storage3DModal from '../three/Storage3DModal'
import { estimatePrice } from '../api/pricing'
import { districtLabelToCode } from '../search/mappers'
import { OwnerKycBlock } from '../shield/OwnerKyc'
import { isHeicFile, isImageFile, preparePhoto } from './photoUpload'
import {
  ACCESS, AMENITIES, CHANNELS, digits, DISTRICTS, HOURS, MAX_PHOTOS, MAX_SIZE, MIN_PHOTOS, metaLine, previewTitle, TERMS, TYPES, typeOf,
} from './listingForm'

const AMEN_ICONS = { h24: Clock, call: Phone, video: Video, heat: Flame, dry: Sun }
const CHANNEL_ICONS = { call: Phone, whatsapp: MessageCircle, telegram: Send, chat: Mail }
const ACCESS_ICONS = { meet: Hand, code: KeyRound, lock: Lock }

export function Select({ value, options, onChange, placeholder, icon, error, disabled }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, open, close)
  return (
    <span className="select-wrap" ref={ref}>
      <button type="button" disabled={disabled} className={`input input--btn ${error ? 'is-error' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="listbox">
        {icon}
        <span className={value ? '' : 'is-placeholder'}>{value || placeholder}</span>
        <ChevronDown size={17} />
      </button>
      {open && (
        <ul className="pop pop--select" role="listbox">
          {options.map((o) => (
            <li key={o}><button type="button" role="option" aria-selected={o === value} onClick={() => { onChange(o); close() }}>{o} {o === value && <Check size={15} />}</button></li>
          ))}
        </ul>
      )}
    </span>
  )
}

function Field({ label, required, hint, error, children, className = '' }) {
  return (
    <div className={`ffield ${className}`}>
      <span className="ffield__label">{label} {required && <i>*</i>} {hint && <em className="ffield__opt">{hint}</em>}</span>
      {children}
      {error && <small className="ffield__error">{error}</small>}
    </div>
  )
}

function CheckChip({ checked, onChange, children }) {
  return (
    <label className={`cchip ${checked ? 'is-on' : ''}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="box">{checked && <Check size={12} strokeWidth={3} />}</span>
      {children}
    </label>
  )
}

const toggleIn = (arr, id) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id])

export function Preview({ f }) {
  const cover = f.photos.find((p) => p.status === 'done' && p.url)
  const type = typeOf(f.type)
  return (
    <div className="lpreview">
      <p className="lpreview__label"><Eye size={16} /> Так увидят арендаторы</p>
      <div className="lpreview__img">
        {cover ? <img src={cover.url} alt="" /> : <span><ImageIcon size={30} /> Фото появится на шаге 3</span>}
      </div>
      <div className="lpreview__chips">
        <span className="fchip fchip--blue"><Icon name={type?.icon || 'garage'} size={13} /> {type?.tag || 'Тип'}</span>
        {f.amen.map((a) => {
          const am = AMENITIES.find((x) => x.id === a)
          const AIcon = AMEN_ICONS[a]
          return <span key={a} className={`fchip ${a === 'h24' ? 'fchip--green' : ''}`}><AIcon size={13} /> {am.chip}</span>
        })}
      </div>
      <h3>{previewTitle(f)}</h3>
      <p className="lpreview__addr"><MapPin size={15} /> {[f.city, f.district].filter(Boolean).join(', ')}{f.address && ` · ${f.address}`}{f.area && ` · ${f.area} м²`}</p>
      <p className="lpreview__price"><strong>{f.price ? formatPrice(digits(f.price)) : '0'} ₸</strong> / месяц</p>
    </div>
  )
}

export function Hint({ children }) {
  return (
    <div className="lhint">
      <b><Info size={17} /> Подсказка</b>
      <p>{children}</p>
    </div>
  )
}

const PRICE_AMENITIES = new Set(['heat', 'h24', 'video', 'lift', 'security', 'power', 'dry', 'car'])

/** «Применить» uses Sanzhar's server-side price model: POST /api/v1/price-estimates. */
function usePriceEstimate(f) {
  const [state, setState] = useState({ key: '', data: null, error: null })
  const area = Number(String(f.area).replace(',', '.'))
  const amen = f.amen.filter((a) => PRICE_AMENITIES.has(a))
  const key = f.type && area > 0 ? JSON.stringify([f.type, area, amen, f.city, f.district]) : ''

  useEffect(() => {
    if (!key) return undefined
    let active = true
    const t = setTimeout(() => {
      const district = f.city === 'Алматы' && f.district ? districtLabelToCode(`Алматы, ${f.district} район`) : undefined
      estimatePrice({ type: f.type, area, amen, district })
        .then((data) => active && setState({ key, data, error: null }))
        .catch((err) => active && setState({ key, data: null, error: err?.status === 401 ? 'auth' : 'error' }))
    }, 450)
    return () => { active = false; clearTimeout(t) }
  }, [key])

  if (!key) return { status: 'empty' }
  if (state.key !== key) return { status: 'loading', data: state.data }
  return state.data ? { status: 'ready', data: state.data } : { status: 'error', error: state.error }
}

function PriceHint({ f, set }) {
  const est = usePriceEstimate(f)
  if (est.status === 'empty') return <p className="ml-hint ml-hint--muted"><BrainCircuit size={16} /> Укажите тип и площадь — ML-модель подскажет рыночную цену</p>
  if (est.status === 'error') {
    return <p className="ml-hint ml-hint--muted"><BrainCircuit size={16} /> {est.error === 'auth' ? 'Войдите в аккаунт, чтобы получить рекомендацию цены' : 'Рекомендация цены сейчас недоступна'}</p>
  }
  const s = est.data
  if (!s) return <p className="ml-hint ml-hint--muted"><BrainCircuit size={16} /> Считаем рыночную цену…</p>
  const cur = Number(digits(f.price))
  const diff = cur ? Math.round(((cur - s.price) / s.price) * 100) : null
  return (
    <div className="ml-hint">
      <BrainCircuit size={18} />
      <span>
        <b>Рекомендуемая цена: {formatPrice(s.price)} ₸ / мес</b>
        <small>
          Обычно {formatPrice(s.low)}–{formatPrice(s.high)} ₸ для такого помещения{s.sampleSize ? ` · модель обучена на ${s.sampleSize} объявлениях` : ''}
          {diff !== null && Math.abs(diff) >= 10 && <em className={diff > 0 ? 'is-high' : 'is-low'}> · ваша цена {diff > 0 ? 'выше' : 'ниже'} на {Math.abs(diff)}%</em>}
        </small>
      </span>
      {cur !== s.price && <button type="button" className="btn btn--soft btn--xs" onClick={() => set({ price: String(s.price) })}>Применить</button>}
    </div>
  )
}

export function StepBasics({ f, set, errors }) {
  const formatPriceInput = (v) => {
    const d = digits(v).slice(0, 7)
    return d ? formatPrice(Number(d)) : ''
  }
  return (
    <section className="panel wpanel">
      <p className="wpanel__eyebrow">Основные данные · шаг 1/4</p>
      <h2>Расскажите, что вы сдаёте</h2>

      <Field label="Тип помещения" required hint="· обязательное поле" error={errors.type}>
        <div className="types" role="radiogroup" aria-label="Тип помещения">
          {TYPES.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={f.type === t.id} className={`type ${f.type === t.id ? 'is-on' : ''}`} onClick={() => set({ type: t.id })}>
              <span className="type__icon"><Icon name={t.icon} size={20} /></span>
              {t.label}
              {f.type === t.id && <span className="type__check"><Check size={12} strokeWidth={3} /></span>}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Название объекта" required error={errors.title}>
        <span className={`input ${errors.title ? 'is-error' : ''}`}>
          <input value={f.title} maxLength={70} onChange={(e) => set({ title: e.target.value })} placeholder="Например: Тёплый гараж у ТРЦ Достык Плаза" />
        </span>
      </Field>

      <div className="form-grid form-grid--3">
        <Field label="Город" required>
          <Select value={f.city} options={Object.keys(DISTRICTS)} onChange={(city) => set({ city, district: '' })} />
        </Field>
        <Field label="Район" required error={errors.district}>
          <Select value={f.district} placeholder="Выберите район" options={DISTRICTS[f.city]} onChange={(district) => set({ district })} error={errors.district} />
        </Field>
        <Field label="Адрес" required error={errors.address}>
          <span className={`input ${errors.address ? 'is-error' : ''}`}><MapPin size={18} /><input value={f.address} onChange={(e) => set({ address: e.target.value })} placeholder="пр. Достык 132" /></span>
        </Field>
      </div>

      <div className="form-grid form-grid--4">
        <Field label="Площадь" required error={errors.area}>
          <span className={`input ${errors.area ? 'is-error' : ''}`}><input value={f.area} inputMode="decimal" onChange={(e) => set({ area: e.target.value.replace(/[^\d.,]/g, '').slice(0, 5) })} placeholder="18" /><em className="unit">м²</em></span>
        </Field>
        <Field label="Высота потолка" error={errors.height}>
          <span className={`input ${errors.height ? 'is-error' : ''}`}><input value={f.height} inputMode="decimal" onChange={(e) => set({ height: e.target.value.replace(/[^\d.,]/g, '').slice(0, 4) })} placeholder="2.5" /><em className="unit">м</em></span>
        </Field>
        <Field label="Цена" required error={errors.price}>
          <span className={`input ${errors.price ? 'is-error' : ''}`}><input value={f.price ? formatPriceInput(f.price) : ''} inputMode="numeric" onChange={(e) => set({ price: digits(e.target.value).slice(0, 7) })} placeholder="45 000" /><em className="unit">₸ / мес</em></span>
        </Field>
        <Field label="Минимальный срок">
          <Select value={f.minTerm} options={TERMS} onChange={(minTerm) => set({ minTerm })} />
        </Field>
      </div>

      <PriceHint f={f} set={set} />

      <Field label="Условия доступа и безопасность">
        <div className="cchips">
          {AMENITIES.map((a) => <CheckChip key={a.id} checked={f.amen.includes(a.id)} onChange={() => set({ amen: toggleIn(f.amen, a.id) })}>{a.label}</CheckChip>)}
        </div>
      </Field>
    </section>
  )
}

function formatPhoneLocal(v) {
  const d = digits(v).replace(/^[78](?=\d{10})/, '').slice(0, 10)
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 8), d.slice(8, 10)].filter(Boolean).join(' ')
}

export function StepContacts({ f, set, errors, userPhone }) {
  const local = formatPhoneLocal(f.phone)
  const verified = digits(f.phone) === digits(userPhone)
  return (
    <section className="panel wpanel">
      <p className="wpanel__eyebrow">Контакты · шаг 2/4</p>
      <h2>Как арендатору связаться с вами?</h2>

      <div className="form-grid form-grid--2">
        <Field label="Имя владельца" required error={errors.owner}>
          <span className={`input ${errors.owner ? 'is-error' : ''}`}><User size={18} /><input value={f.owner} onChange={(e) => set({ owner: e.target.value })} autoComplete="name" /></span>
        </Field>
        <Field label="Номер телефона" required error={errors.phone}>
          <span className={`input ${errors.phone ? 'is-error' : 'input--strong'}`}>
            <span className="phone-cc"><span className="kz-flag" aria-hidden="true" /> +7</span>
            <input value={local} inputMode="tel" onChange={(e) => set({ phone: `+7 ${formatPhoneLocal(e.target.value)}` })} placeholder="777 655 44 33" autoComplete="tel-national" />
            {verified ? <span className="sms-ok"><Check size={12} strokeWidth={3} /> Подтверждён по SMS</span> : local.length === 13 && <span className="sms-pending">Подтвердим по SMS</span>}
          </span>
        </Field>
        <Field label="Email" hint="(необязательно)" error={errors.email}>
          <span className={`input ${errors.email ? 'is-error' : ''}`}><Mail size={18} /><input type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} placeholder="name@mail.kz" /></span>
        </Field>
        <Field label="Удобное время для связи">
          <Select value={f.hours} options={HOURS} onChange={(hours) => set({ hours })} />
        </Field>
      </div>

      <Field label="Способы связи" error={errors.channels}>
        <div className="cchips">
          {CHANNELS.map((c) => {
            const CIcon = CHANNEL_ICONS[c.id]
            return <CheckChip key={c.id} checked={f.channels.includes(c.id)} onChange={() => set({ channels: toggleIn(f.channels, c.id) })}><CIcon size={17} className="cchip__icon" /> {c.label}</CheckChip>
          })}
        </div>
      </Field>

      <Field label="Как арендатор получает доступ?">
        <div className="access-cards" role="radiogroup">
          {ACCESS.map((a) => {
            const AIcon = ACCESS_ICONS[a.id]
            return (
              <label key={a.id} className={`acard ${f.access === a.id ? 'is-on' : ''}`}>
                <input type="radio" name="access" checked={f.access === a.id} onChange={() => set({ access: a.id })} />
                <span className="acard__icon"><AIcon size={19} /></span>
                <span className="method__radio" aria-hidden="true" />
                <b>{a.title}</b>
                <small>{a.hint}</small>
              </label>
            )
          })}
        </div>
      </Field>

      <label className="hide-row">
        <span className="tgl"><input type="checkbox" role="switch" checked={f.hidePhone} onChange={(e) => set({ hidePhone: e.target.checked })} /><span className="switch" aria-hidden="true" /></span>
        <span>
          <b>Скрывать номер до подтверждения бронирования</b>
          <small>Арендаторы увидят номер только после того, как вы примете заявку</small>
        </span>
      </label>
    </section>
  )
}

const PHOTO_TIPS = [
  { Icon: ImageIcon, title: 'Общий план', text: 'Снимите помещение из угла, чтобы была видна вся площадь' },
  { Icon: (p) => <Icon name="room" {...p} />, title: 'Вход и ворота', text: 'Арендатору важно понять, как заехать и выгрузить вещи' },
  { Icon: Lock, title: 'Замок и охрана', text: 'Замок, камеры, шлагбаум — всё, что даёт ощущение безопасности' },
  { Icon: Sun, title: 'Дневной свет', text: 'Включите освещение или снимайте днём' },
]

export function PhotoTips() {
  return (
    <aside className="panel ptips">
      <h2>Какие фото нужны</h2>
      <ul>
        {PHOTO_TIPS.map((t) => (
          <li key={t.title}>
            <span className="ptips__icon"><t.Icon size={18} /></span>
            <span><b>{t.title}</b><small>{t.text}</small></span>
          </li>
        ))}
      </ul>
      <p className="ptips__note"><Info size={16} /> Фото проверит модератор при публикации</p>
    </aside>
  )
}

export function StepPhotos({ f, setPhotos, errors, uploadPhoto, deletePhoto }) {
  const inputRef = useRef(null)
  const replaceRef = useRef(null)
  const [over, setOver] = useState(false)
  const [dragId, setDragId] = useState(null)
  const pending = useRef(new Map())

  usePhotoQuality(f.photos, setPhotos)
  const ok = f.photos.filter((p) => p.status === 'done' && p.url).length
  const counted = f.photos.filter((p) => p.status !== 'error').length

  // HEIC → JPEG in the browser (existing step), then upload: the photo gets a permanent mediaId + URL.
  const upload = async (file, photo, replaceMediaId = null) => {
    const task = { cancelled: false }
    pending.current.set(photo.id, task)
    let localUrl = null
    try {
      const prepared = await preparePhoto(file)
      localUrl = prepared.url
      if (task.cancelled) return
      setPhotos((list) => list.map((p) => (p.id === photo.id ? { ...p, url: localUrl, progress: 60, processingLabel: 'Загружаем на сервер…' } : p)))
      const name = (file.name || 'photo').replace(/\.(heic|heif)$/i, '.jpg')
      const media = await uploadPhoto(prepared.blob, name, replaceMediaId)
      if (task.cancelled) {
        void deletePhoto(media.mediaId)
        return
      }
      setPhotos((list) => list.map((p) => (p.id === photo.id
        ? { ...p, id: media.mediaId, mediaId: media.mediaId, url: media.url, progress: 100, status: 'done', quality: undefined, processingLabel: undefined }
        : p)))
    } catch (error) {
      if (!task.cancelled) setPhotos((list) => list.map((p) => (p.id === photo.id ? { ...p, url: null, status: 'error', error: error.message, progress: 0 } : p)))
    } finally {
      if (localUrl) setTimeout(() => URL.revokeObjectURL(localUrl), 1000)
      pending.current.delete(photo.id)
    }
  }

  const discard = (id) => {
    const task = pending.current.get(id)
    if (task) task.cancelled = true
  }

  const toPhoto = (file) => {
    const id = crypto.randomUUID()
    if (file.size > MAX_SIZE) return { id, name: file.name, status: 'error', error: 'Файл больше 10 МБ', progress: 0 }
    return { id, name: file.name, url: null, status: 'uploading', progress: 0, processingLabel: isHeicFile(file) ? 'Конвертируем HEIC…' : 'Подготавливаем фото…' }
  }

  const addFiles = (files) => {
    const list = [...files].filter(isImageFile)
    const room = MAX_PHOTOS - counted
    const next = list.slice(0, Math.max(0, room)).map((file) => ({ file, photo: toPhoto(file) }))
    setPhotos((cur) => [...cur, ...next.map(({ photo }) => photo)])
    next.filter(({ photo }) => photo.status === 'uploading').forEach(({ file, photo }) => { void upload(file, photo) })
  }

  const replace = (file) => {
    const target = replaceRef.current?.dataset.id
    if (!file || !target || !isImageFile(file)) return
    const old = f.photos.find((x) => x.id === target)
    discard(target)
    const p = toPhoto(file)
    setPhotos((list) => list.map((x) => (x.id === target ? p : x)))
    if (p.status === 'uploading') void upload(file, p, old?.mediaId || null)
    else if (old?.mediaId) void deletePhoto(old.mediaId)
  }

  const remove = (id) => {
    const photo = f.photos.find((p) => p.id === id)
    discard(id)
    setPhotos((list) => list.filter((p) => p.id !== id))
    if (photo?.mediaId) void deletePhoto(photo.mediaId)
  }

  const move = (fromId, toId) => {
    if (!fromId || fromId === toId) return
    setPhotos((list) => {
      const from = list.findIndex((p) => p.id === fromId)
      const to = list.findIndex((p) => p.id === toId)
      const copy = [...list]
      const [item] = copy.splice(from, 1)
      copy.splice(to, 0, item)
      return copy
    })
  }

  const makeCover = (id) => setPhotos((list) => [list.find((p) => p.id === id), ...list.filter((p) => p.id !== id)])

  return (
    <section className="panel wpanel">
      <h2>Фотографии помещения</h2>
      <p className="panel__sub">Хорошие фото — главный фактор выбора. Покажите помещение целиком, вход и замок.</p>

      <div
        className={`dropzone ${over ? 'is-over' : ''}`}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files) }}
      >
        <span className="dropzone__icon"><Upload size={22} /></span>
        <p><b>Перетащите фото сюда</b> или <button type="button" onClick={() => inputRef.current.click()}>выберите на компьютере</button></p>
        <small>JPG, PNG, HEIC · до 10 МБ каждое · минимум {MIN_PHOTOS}, максимум {MAX_PHOTOS} фото</small>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/heic,image/heif,.heic,.heif" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
      </div>

      <div className="photos-head">
        <span><ImageIcon size={17} /> <b>Загружено {ok} из {MAX_PHOTOS} фото</b> <em>(минимум {MIN_PHOTOS})</em></span>
        {ok >= MIN_PHOTOS && <span className="min-ok"><Check size={14} /> Минимум выполнен</span>}
      </div>
      <span className="bar bar--green"><i style={{ width: `${(ok / MAX_PHOTOS) * 100}%` }} /></span>
      {errors.photos && <small className="ffield__error">{errors.photos}</small>}

      <ul className="pgrid">
        {f.photos.map((p, i) => (
          <li
            key={p.id}
            className={`ptile ${p.status === 'error' ? 'ptile--error' : ''} ${dragId === p.id ? 'is-dragging' : ''}`}
            draggable={p.status === 'done'}
            onDragStart={(e) => { setDragId(p.id); e.dataTransfer.effectAllowed = 'move' }}
            onDragEnd={() => setDragId(null)}
            onDragOver={(e) => { if (dragId) e.preventDefault() }}
            onDrop={(e) => { e.preventDefault(); move(dragId, p.id); setDragId(null) }}
          >
            {p.status === 'error' ? (
              <div className="ptile__err">
                <AlertTriangle size={20} />
                <b>{p.error}</b>
                <small>{p.name}</small>
                <span>
                  <button type="button" onClick={() => { replaceRef.current.dataset.id = p.id; replaceRef.current.click() }}>Заменить</button>
                  <button type="button" onClick={() => remove(p.id)}>Удалить</button>
                </span>
              </div>
            ) : (
              <>
                {p.url ? <img src={p.url} alt={`Фото ${i + 1}`} /> : <span className="ptile__heic"><ImageIcon size={22} /> {p.name}</span>}
                {p.status === 'uploading' && (
                  <span className="ptile__upload">
                    {p.processingLabel || 'Подготавливаем фото…'}
                  </span>
                )}
                {p.status === 'done' && <QualityBadge q={p.quality} />}
                {i === 0 && p.status === 'done' && <span className="ptile__cover"><Star size={12} /> Обложка</span>}
                {i > 0 && p.status === 'done' && (
                  <button type="button" className="ptile__make" onClick={() => makeCover(p.id)} title="Сделать обложкой" aria-label={`Сделать фото ${i + 1} обложкой`}><Star size={14} /></button>
                )}
                <button type="button" className="ptile__del" onClick={() => remove(p.id)} aria-label={`Удалить фото ${i + 1}`}><Trash2 size={15} /></button>
                {p.status === 'done' && <span className="ptile__grip" aria-hidden="true"><GripVertical size={15} /></span>}
              </>
            )}
          </li>
        ))}
        {counted < MAX_PHOTOS && (
          <li>
            <button type="button" className="ptile ptile--add" onClick={() => inputRef.current.click()}><Plus size={24} /> Добавить</button>
          </li>
        )}
      </ul>
      <input ref={replaceRef} type="file" accept="image/jpeg,image/png,image/heic,image/heif,.heic,.heif" hidden onChange={(e) => { replace(e.target.files[0]); e.target.value = '' }} />
      <p className="photos-note"><GripVertical size={15} /> Перетаскивайте фото, чтобы изменить порядок. Первое фото становится обложкой объявления в каталоге.</p>
    </section>
  )
}

export function StepModel({ f, set, errors, prepare }) {
  return <Model3DPanel f={f} set={set} error={errors.model3d} prepare={prepare} />
}

function Row({ label, children }) {
  return <div className="rv__row"><dt>{label}</dt><dd>{children}</dd></div>
}

export function StepReview({ f, set, goTo, errors }) {
  const [open3d, setOpen3d] = useState(false)
  const m = modelState(f) === 'ready' ? f.model3d : null
  const photos = f.photos.filter((p) => p.status === 'done')
  const type = typeOf(f.type)
  const amen = AMENITIES.filter((a) => f.amen.includes(a.id)).map((a) => a.review)
  const amenText = amen.length ? amen.join(', ').replace(/^./, (c) => c.toUpperCase()) : 'не указаны'
  const access = ACCESS.find((a) => a.id === f.access)
  return (
    <div className="review-step">
      <aside className="panel rv-preview">
        <p className="lpreview__label"><Eye size={17} /> Так объявление увидят арендаторы</p>
        <article className="lcard">
          <div className="lcard__media">
            {photos[0]?.url ? <img src={photos[0].url} alt="" /> : <span className="lpreview__img"><ImageIcon size={26} /></span>}
            <span className="tag"><Icon name={type?.icon || 'garage'} size={13} /> {type?.tag}</span>
            <span className="like" aria-hidden="true"><Heart size={18} /></span>
            {m && <button type="button" className="view3d-btn" onClick={() => setOpen3d(true)}><Rotate3d size={16} /> Смотреть 3D</button>}
          </div>
          <div className="lcard__body">
            <div className="lcard__top"><h3>{previewTitle(f)}</h3><span className="lcard__rating"><Star size={15} /> Новое</span></div>
            <p className="lcard__addr"><MapPin size={15} /> {f.address}</p>
            <div className="lcard__chips">
              {f.amen.filter((a) => a !== 'dry').slice(0, 3).map((a) => {
                const AIcon = AMEN_ICONS[a]
                return <span key={a} className={`fchip ${a === 'h24' ? 'fchip--green' : ''}`}><AIcon size={13} /> {AMENITIES.find((x) => x.id === a).chip}</span>
              })}
            </div>
            <div className="lcard__foot">
              <p className="price"><strong>{formatPrice(digits(f.price))} ₸</strong> / мес</p>
              <span className="btn btn--outline btn--sm" aria-hidden="true">Смотреть</span>
            </div>
          </div>
        </article>
        <span className="soft-pill soft-pill--blue"><Eye size={13} /> Проверка владельцем</span>
      </aside>

      <section className="panel rv">
        <h2>Проверьте объявление перед отправкой</h2>
        <div className="rv__sec">
          <div className="rv__head"><h3>Основные данные</h3><button type="button" className="link-blue" onClick={() => goTo(0)}><Pencil size={15} /> Изменить</button></div>
          <dl>
            <Row label="Название">{f.title}</Row>
            <Row label="Тип помещения">{type?.tag}</Row>
            <Row label="Площадь / высота">{f.area} м²{f.height && ` · ${String(f.height).replace(',', '.')} м`}</Row>
            <Row label="Цена">{formatPrice(digits(f.price))} ₸ / мес · мин. срок {f.minTerm}</Row>
            <Row label="Удобства">{amenText}</Row>
          </dl>
        </div>
        <div className="rv__sec">
          <div className="rv__head"><h3>Адрес и контакты</h3><button type="button" className="link-blue" onClick={() => goTo(1)}><Pencil size={15} /> Изменить</button></div>
          <dl>
            <Row label="Адрес">{f.city}, {f.district} р-н, {f.address}</Row>
            <Row label="Телефон">{f.phone} · {f.hours.toLowerCase()}{f.hidePhone && ' · скрыт до брони'}</Row>
            <Row label="Связь">{CHANNELS.filter((c) => f.channels.includes(c.id)).map((c) => c.label).join(', ')}</Row>
            <Row label="Доступ">{access.review}</Row>
          </dl>
        </div>
        <div className="rv__sec">
          <div className="rv__head"><h3>Фотографии · {photos.length}</h3><button type="button" className="link-blue" onClick={() => goTo(2)}><Pencil size={15} /> Изменить</button></div>
          <div className="rv__photos">{photos.map((p, i) => (p.url ? <img key={p.id} src={p.url} alt={`Фото ${i + 1}`} /> : <span key={p.id} className="rv__heic">HEIC</span>))}</div>
        </div>
        <div className="rv__sec">
          <div className="rv__head"><h3>3D-модель</h3><button type="button" className="link-blue" onClick={() => goTo(2)}><Pencil size={15} /> Изменить</button></div>
          <dl>
            <Row label="Статус">{m ? <>Готова · {m.source === 'ai' ? 'распознана ИИ' : 'по анализу фото'} · {String(m.room.width).replace('.', ',')} × {String(m.room.depth).replace('.', ',')} × {String(m.room.height).replace('.', ',')} м <button type="button" className="link-blue" onClick={() => setOpen3d(true)}><Rotate3d size={15} /> Открыть</button></> : <span className="text-red">Не сгенерирована</span>}</Row>
          </dl>
        </div>
        {m && <Storage3DModal open={open3d} onClose={() => setOpen3d(false)} room={m.room} initialItems={m.fixtures} title="3D-модель вашего помещения" subtitle="Так её увидят арендаторы в объявлении" />}

        <OwnerKycBlock form={f} ownerName={f.owner} />

        <label className={`check rv__confirm ${errors.confirm ? 'is-error' : ''}`}>
          <input type="checkbox" checked={f.confirm} onChange={(e) => set({ confirm: e.target.checked })} />
          <span className="box">{f.confirm && <Check size={12} strokeWidth={3} />}</span>
          Подтверждаю, что я владелец помещения (или имею право сдавать его), данные указаны верно, и принимаю договор хранителя (Глава 39 ГК РК)
        </label>
        <div className="mod-note">
          <Clock size={19} />
          <div>
            <b>Дальше — модерация (обычно 30–40 минут)</b>
            <p>Пока идёт проверка, объявление не видно в поиске. Мы пришлём уведомление, когда оно будет опубликовано или потребует правок.</p>
          </div>
        </div>
      </section>
    </div>
  )
}

