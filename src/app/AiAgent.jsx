import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera, ChevronDown, Clock, Filter, Flame, Info, Loader2, MapPin, Navigation, Pencil, Plus, ShieldCheck,
  Sparkles, Video, X, Droplets,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Modal from '../components/Modal'
import Dropdown from '../components/Dropdown'
import useClickOutside from '../components/useClickOutside'
import { DEMO_QUERY, RADII, SAMPLE_PHOTOS } from './appData'
import { formatPrice } from './spaceFit'
import { DISTRICTS } from '../search/geo'
import { hasAccessToken } from '../api/client'
import { listingsApi } from '../api/listings'
import { askAssistant, fetchNearbyPreview, resolveOrigin } from './assistant'

const MAX_TEXT = 500
const MAX_PHOTOS = 10
const MAP_W = 720
const MAP_H = 410
const CENTER = { x: 360, y: 205 }
const BASE_R = 125

const SORTS = [
  { id: 'distance', label: 'По расстоянию' },
  { id: 'price', label: 'По цене' },
  { id: 'match', label: 'По совпадению' },
]

const SIZE_PRESETS = [
  'Коробки примерно 40×40×60 см',
  'Коробки 60×40×40 см',
  'Крупная мебель ~2 м длиной',
  'Нужно около 3–5 м²',
  'Нужно около 6–10 м²',
]

const TAG_ICONS = { '24/7': Clock, Охрана: ShieldCheck, Видео: Video, Сухо: Droplets, Отопление: Flame }
const DISTRICT_LABELS = DISTRICTS.map((d) => d.label)

function meLabel(origin) {
  return origin.mine ? 'Вы здесь' : origin.label.replace(/^Алматы,\s*/, '')
}

function pinPosition(place, scale) {
  const r = (place.km / scale) * BASE_R
  const a = (place.angle * Math.PI) / 180
  return { x: CENTER.x + r * Math.cos(a), y: CENTER.y + r * Math.sin(a) }
}

function pinsWithoutOverlap(places, scale, active, label) {
  const placed = []
  const labelHalf = label.length * 4.6 + 52
  const underLabel = (pos) => Math.abs(pos.x - CENTER.x) < labelHalf && pos.y > CENTER.y + 18 && pos.y < CENTER.y + 82
  const ordered = [...places].sort((a, b) => (b.id === active) - (a.id === active) || a.km - b.km)
  for (const p of ordered) {
    const pos = pinPosition(p, scale)
    if (pos.x < 20 || pos.x > MAP_W - 20 || pos.y < 14 || pos.y > MAP_H - 14) continue
    if (p.id !== active && underLabel(pos)) continue
    if (placed.some((q) => Math.abs(q.pos.x - pos.x) < 86 && Math.abs(q.pos.y - pos.y) < 30)) continue
    placed.push({ p, pos })
  }
  return placed
}

function AgentMap({ radius, places, active, onPick, label = 'Вы здесь', className = '' }) {
  const r = radius.km === Infinity ? null : (radius.km / radius.scale) * BASE_R
  return (
    <div className={`agent-map ${className}`} aria-label="Карта ближайших мест">
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width={MAP_W} height={MAP_H} fill="#e9eef6" />
        <ellipse cx="578" cy="240" rx="62" ry="42" fill="#d6eadb" />
        <ellipse cx="90" cy="360" rx="70" ry="40" fill="#d6eadb" />
        {[225, 479].map((x) => <rect key={x} x={x} y="0" width="9" height={MAP_H} fill="#fff" />)}
        {[120, 205].map((y) => <rect key={y} x="0" y={y} width={MAP_W} height="9" fill="#fff" />)}
        <path d="M0 190 L122 8" stroke="#fff" strokeWidth="7" />
        {r && <circle cx={CENTER.x} cy={CENTER.y} r={r} fill="rgba(59,107,246,.12)" stroke="#7d9cf0" strokeWidth="1.5" strokeDasharray="5 5" />}
      </svg>
      <div className="agent-map__me" style={{ left: `${(CENTER.x / MAP_W) * 100}%`, top: `${(CENTER.y / MAP_H) * 100}%` }}>
        <span />
        <em>{label}</em>
      </div>
      {pinsWithoutOverlap(places, radius.scale, active, label).map(({ p, pos }) => {
        const inside = p.km <= radius.km
        return (
          <button
            key={p.id}
            className={`agent-pin ${active === p.id ? 'is-active' : ''} ${inside ? '' : 'is-out'}`}
            style={{ left: `${(pos.x / MAP_W) * 100}%`, top: `${(pos.y / MAP_H) * 100}%` }}
            onClick={() => onPick(p.id)}
            aria-label={`${p.title}, ${p.km} км`}
          >
            <MapPin size={12} /> {p.km} км
          </button>
        )
      })}
    </div>
  )
}

function AgentForm({ data, setData, onSubmit, loading, slow }) {
  const fileRef = useRef(null)
  const [geo, setGeo] = useState(data.geo ? 'ok' : 'idle')
  const [active, setActive] = useState(null)
  const [places, setPlaces] = useState([])
  const radius = RADII.find((r) => r.id === data.radius) || RADII[1]
  const origin = resolveOrigin({ geo: data.geo, place: null, district: data.district })

  useEffect(() => {
    const controller = new AbortController()
    fetchNearbyPreview(origin, { limit: 30, signal: controller.signal })
      .then(setPlaces)
      .catch(() => {})
    return () => controller.abort()
  }, [origin.lat, origin.lng])

  const addFiles = (files) => {
    const valid = [...files].filter((f) => f.type.startsWith('image/'))
    const urls = valid.map((f) => URL.createObjectURL(f))
    setData((d) => ({
      ...d,
      photos: [...d.photos, ...urls].slice(0, MAX_PHOTOS),
      photoFiles: [...(d.photoFiles || []), ...valid].slice(0, MAX_PHOTOS),
    }))
  }

  const locate = () => {
    setGeo('loading')
    if (!navigator.geolocation) return setGeo('denied')
    navigator.geolocation.getCurrentPosition(
      (pos) => { setGeo('ok'); setData((d) => ({ ...d, geo: { lat: pos.coords.latitude, lng: pos.coords.longitude } })) },
      () => { setGeo('denied'); setData((d) => ({ ...d, geo: null })) },
      { timeout: 8000 },
    )
  }

  return (
    <form className="agent" onSubmit={(e) => { e.preventDefault(); onSubmit() }}>
      <div className="agent__grid">
        <div className="agent__left">
          <label className="agent__step" htmlFor="agent-text">1. Что нужно хранить?</label>
          <div className="agent__textarea">
            <textarea
              id="agent-text"
              value={data.text}
              maxLength={MAX_TEXT}
              rows={2}
              placeholder="Например: диван, 2 шкафа и 10 коробок, до 30 000 ₸, рядом с Абая, нужна охрана"
              onChange={(e) => setData((d) => ({ ...d, text: e.target.value }))}
            />
            <div className="agent__textarea-foot">
              <button type="button" className="chip-btn" onClick={() => fileRef.current?.click()}>
                <Camera size={15} /> Прикрепить фото
              </button>
              <span>{data.text.length} / {MAX_TEXT}</span>
            </div>
          </div>

          <p className="agent__sub"><strong>Фото вещей</strong> необязательно · до {MAX_PHOTOS} фото</p>
          <div className="agent__photos">
            {data.photos.map((src, i) => (
              <div key={src + i} className="thumb">
                <img src={src} alt={`Фото вещей ${i + 1}`} />
                <button type="button" aria-label="Удалить фото" onClick={() => setData((d) => ({ ...d, photos: d.photos.filter((_, j) => j !== i) }))}>
                  <X size={11} strokeWidth={3} />
                </button>
              </div>
            ))}
            {data.photos.length < MAX_PHOTOS && (
              <button type="button" className="thumb thumb--add" onClick={() => fileRef.current?.click()}>
                <Plus size={18} /> Фото
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
          </div>

          <p className="agent__step">
            2. Где искать?
            {geo === 'ok' && <span className="geo-ok">{origin.note ? 'Вы не в Алматы' : 'Геопозиция определена'}</span>}
            {geo === 'loading' && <span className="geo-wait">Определяем…</span>}
            {geo === 'denied' && <span className="geo-bad">Нет доступа к геопозиции</span>}
          </p>
          <div className="agent__where">
            <Dropdown
              icon={<MapPin size={19} />}
              label=""
              value={data.geo ? 'Рядом со мной' : data.district}
              options={DISTRICT_LABELS}
              onChange={(v) => { setGeo('idle'); setData((d) => ({ ...d, district: v, geo: null })) }}
              className="field--box"
            />
            <button type="button" className={`btn ${data.geo ? 'btn--primary' : 'btn--soft'}`} onClick={locate}>
              {geo === 'loading' ? <Loader2 size={17} className="spin" /> : <Navigation size={17} />} Рядом со мной
            </button>
          </div>
          <label className="input agent__address">
            <MapPin size={17} />
            <input
              value={data.address}
              maxLength={200}
              placeholder="Или адрес / ориентир: ул. Сатпаева 30, ТРЦ Мега…"
              aria-label="Адрес или ориентир"
              onChange={(e) => setData((d) => ({ ...d, address: e.target.value }))}
            />
          </label>
          <div className="agent__radius">
            <span>Радиус:</span>
            {RADII.map((r) => (
              <button type="button" key={r.id} className={data.radius === r.id ? 'is-active' : ''} aria-pressed={data.radius === r.id} onClick={() => setData((d) => ({ ...d, radius: r.id }))}>
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <AgentMap radius={radius} places={places} active={active} onPick={setActive} label={meLabel(origin)} />
      </div>

      <button type="submit" className="btn btn--gradient btn--block btn--lg" disabled={loading || !data.text.trim()}>
        {loading ? <><Loader2 size={19} className="spin" /> {slow ? 'Основной ИИ занят, подключаем запасной — ещё несколько секунд…' : 'AI разбирает запрос…'}</> : <><Sparkles size={19} /> Рассчитать и подобрать места</>}
      </button>
    </form>
  )
}

function SortSelect({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useClickOutside(ref, open, () => setOpen(false))
  return (
    <div className="sort" ref={ref}>
      <button className="sort__btn" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Filter size={16} /> {SORTS.find((s) => s.id === value).label} <ChevronDown size={16} />
      </button>
      {open && (
        <ul className="pop pop--sort" role="listbox">
          {SORTS.map((s) => (
            <li key={s.id}>
              <button role="option" aria-selected={s.id === value} onClick={() => { onChange(s.id); setOpen(false) }}>{s.label}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Results({ result, onOpen }) {
  const [sort, setSort] = useState('distance')
  const [showAll, setShowAll] = useState(false)
  const [active, setActive] = useState(null)
  const { fit, origin, radius } = result

  const found = useMemo(() => {
    const by = { distance: (a, b) => a.km - b.km, price: (a, b) => a.price - b.price, match: (a, b) => b.match - a.match }
    return [...result.found].sort(by[sort])
  }, [result.found, sort])
  const bestId = found.length ? found.reduce((b, p) => (p.match > b.match ? p : b)).id : null
  const visible = showAll || found.findIndex((p) => p.id === active) >= 4 ? found : found.slice(0, 4)

  const pick = (id) => {
    setActive(id)
    requestAnimationFrame(() => document.getElementById(`match-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }

  return (
    <div className="result">
      {result.summary && <p className="result__summary"><Sparkles size={17} /> {result.summary}</p>}
      {result.notes.map((n) => <p key={n} className="result__note"><Info size={16} /> {n}</p>)}

      {fit && (
        <>
          <div className="fit">
            <div className="fit__main">
              <span className="fit__label"><Sparkles size={15} /> Рекомендуемая площадь</span>
              <strong className="fit__value">{fit.low}–{fit.high} м²</strong>
              <p>объём ~{fit.volume} м³ · высота потолка от 2.2 м</p>
              <div className="fit__kinds">
                {fit.kinds.map((k) => <span key={k}>{k}</span>)}
              </div>
            </div>
            <ul className="fit__rows">
              {fit.rows.map((r) => (
                <li key={r.label}>
                  <span className="fit__name">{r.label}</span>
                  <span className="fit__bar"><i style={{ width: `${Math.max(4, r.share * 100)}%` }} /></span>
                  <span className="fit__vol">{r.volume} м³</span>
                </li>
              ))}
            </ul>
          </div>
          {fit.tip && <p className="result__tip"><Info size={17} /> {fit.tip}</p>}
        </>
      )}

      <div className="result__head">
        <h3>Ближайшие подходящие помещения</h3>
        <span className="count-pill">{found.length} найдено</span>
        <SortSelect value={sort} onChange={setSort} />
      </div>

      <AgentMap radius={radius} places={found} active={active} onPick={pick} label={meLabel(origin)} className="agent-map--result" />

      {found.length === 0 ? (
        <p className="result__empty">В радиусе {radius.label} пока нет подходящих мест. Расширьте радиус или смягчите условия.</p>
      ) : (
        <ul className="matches">
          {visible.map((p) => {
            const best = p.id === bestId
            return (
              <li key={p.id} id={`match-${p.id}`} className={`match ${best ? 'is-best' : ''} ${active === p.id ? 'is-active' : ''}`}>
                <div className="match__img">
                  <img src={p.img} alt={p.title} />
                  {best && <span className="match__best">Лучший вариант</span>}
                </div>
                <div className="match__body">
                  <h4>{p.title} <span className="chip">{p.type}</span></h4>
                  <p className="match__addr"><MapPin size={15} /> {p.address}</p>
                  <div className="match__tags">
                    <span className="tag-dark"><MapPin size={13} /> {p.km} км {origin.mine ? 'от вас' : 'от точки'}</span>
                    <span className="tag-green"><Sparkles size={13} /> Подходит {p.match}%</span>
                    {p.tags.map((t) => {
                      const TagIcon = TAG_ICONS[t] || Info
                      return <span key={t} className="tag-blue"><TagIcon size={13} /> {t}</span>
                    })}
                  </div>
                </div>
                <div className="match__side">
                  <p className="match__price"><strong>{formatPrice(p.price)} ₸</strong> /мес</p>
                  <button className={`btn btn--sm ${best ? 'btn--primary' : 'btn--outline'}`} onClick={() => onOpen(p.listingId)}>
                    Смотреть
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {found.length > 4 && (
        <button className="btn btn--outline btn--block result__more" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Свернуть' : `Показать ещё ${found.length - 4}`}
        </button>
      )}
    </div>
  )
}

function ClarifyStep({ result, clarification, setClarification, onSubmit, onSkip, loading, slow }) {
  const addPreset = (preset) => {
    setClarification((prev) => {
      const clean = prev.trim()
      if (!clean) return preset
      if (clean.includes(preset)) return prev
      return `${clean}, ${preset.toLowerCase()}`
    })
  }

  return (
    <form className="clarify" onSubmit={(e) => { e.preventDefault(); onSubmit() }}>
      <div className="clarify__card">
        <p className="clarify__eyebrow"><Sparkles size={15} /> Уточнение размеров</p>
        <p className="clarify__question">{result.clarificationQuestion}</p>

        {result.clarificationItems?.length > 0 && (
          <div className="clarify__items">
            <span>Распознано:</span>
            {result.clarificationItems.map((item) => (
              <em key={item}>{item}</em>
            ))}
          </div>
        )}

        {result.fit && (
          <p className="clarify__preview">
            Предварительная оценка без точных габаритов: <strong>{result.fit.low}–{result.fit.high} м²</strong>
          </p>
        )}
      </div>

      <label className="agent__step" htmlFor="agent-clarify">Укажите размер коробок/вещей или желаемую квадратуру</label>
      <div className="clarify__presets">
        {SIZE_PRESETS.map((preset) => (
          <button type="button" key={preset} className="chip-btn" onClick={() => addPreset(preset)}>
            + {preset}
          </button>
        ))}
      </div>

      <div className="agent__textarea">
        <textarea
          id="agent-clarify"
          value={clarification}
          maxLength={MAX_TEXT}
          rows={3}
          placeholder="Например: коробки стандартные 40×40×60 см, диван 2.2 м, либо подберите помещение около 5 м²"
          onChange={(e) => setClarification(e.target.value)}
        />
        <div className="agent__textarea-foot">
          <span>На основе этого ответа ИИ пересчитает объём и отфильтрует места</span>
          <span>{clarification.length} / {MAX_TEXT}</span>
        </div>
      </div>

      <div className="clarify__actions">
        <button type="submit" className="btn btn--gradient btn--lg" disabled={loading || !clarification.trim()}>
          {loading ? <><Loader2 size={19} className="spin" /> {slow ? 'Подключаем запасной ИИ…' : 'Пересчитываем площадь…'}</> : <><Sparkles size={19} /> Уточнить и подобрать места</>}
        </button>
        <button type="button" className="btn btn--outline btn--lg" disabled={loading} onClick={onSkip}>
          Пропустить и показать расчёт
        </button>
      </div>
    </form>
  )
}

export default function AiAgent({ open, initialText, onClose }) {
  const navigate = useNavigate()
  const [step, setStep] = useState('form')
  const [loading, setLoading] = useState(false)
  const [slow, setSlow] = useState(false)
  const [result, setResult] = useState(null)
  const [clarification, setClarification] = useState('')
  const [uploadedPhotoIds, setUploadedPhotoIds] = useState([])
  const [error, setError] = useState('')
  const [data, setData] = useState({ text: DEMO_QUERY, photos: SAMPLE_PHOTOS, photoFiles: [], district: DISTRICT_LABELS[0], address: '', geo: null, radius: 3 })

  useEffect(() => {
    if (!open) return
    setStep('form')
    setClarification('')
    setUploadedPhotoIds([])
    setError('')
    if (initialText !== undefined) setData((d) => ({ ...d, text: initialText }))
  }, [open, initialText])

  const calculate = async ({ extraClarification } = {}) => {
    setError('')
    setLoading(true)
    setSlow(false)
    const slowTimer = setTimeout(() => setSlow(true), 6000)
    try {
      const selectedRadius = RADII.find((r) => r.id === data.radius)
      const radiusKm = selectedRadius && Number.isFinite(selectedRadius.km) ? selectedRadius.km : undefined
      let photoMediaIds = uploadedPhotoIds
      if (!extraClarification && hasAccessToken() && data.photoFiles?.length && photoMediaIds.length === 0) {
        const nextIds = []
        for (const file of data.photoFiles.slice(0, 5)) {
          try {
            const uploaded = await listingsApi.uploadMedia(file, { purpose: 'assistant' })
            const mediaId = uploaded?.media?.mediaId || uploaded?.mediaId
            if (mediaId) nextIds.push(mediaId)
          } catch {
          }
        }
        photoMediaIds = nextIds
        setUploadedPhotoIds(nextIds)
      }
      const mapped = await askAssistant({
        text: data.text,
        address: data.address,
        geo: data.geo,
        district: data.district,
        radiusKm,
        photoMediaIds,
        clarification: extraClarification,
      })
      setResult(mapped)
      setStep(!extraClarification && mapped.needsClarification ? 'clarify' : 'result')
    } catch (e) {
      if (e?.status === 401) {
        setError('AI-ассистент доступен только авторизованным пользователям. Войдите в аккаунт.')
      } else if (e?.status === 429) {
        setError('Превышен лимит запросов (10 в минуту). Подождите немного и попробуйте снова.')
      } else {
        setError(`Не удалось связаться с сервером: ${e.message}`)
      }
    } finally {
      clearTimeout(slowTimer)
      setLoading(false)
    }
  }

  const isResult = step === 'result' && result
  const isClarify = step === 'clarify' && result
  const bodyRef = useRef(null)

  useEffect(() => {
    bodyRef.current?.closest('.modal')?.scrollTo({ top: 0 })
  }, [step])

  return (
    <Modal open={open} onClose={onClose} labelledBy="agent-title" className={isResult ? 'modal--result' : 'modal--agent'}>
      <div className="modal__head">
        <span className="ai-tile"><Sparkles size={22} /></span>
        <div className="modal__titles">
          {isResult ? (
            <>
              <h2 id="agent-title">Результат подбора <span className="ai-tag"><Sparkles size={12} /> AI Space Fit</span></h2>
              <p>{data.text}{clarification.trim() ? ` · ${clarification.trim()}` : ''} · {result.origin.label} · {result.radius.label}</p>
            </>
          ) : isClarify ? (
            <>
              <h2 id="agent-title">Уточнение параметров <span className="ai-tag"><Sparkles size={12} /> AI Space Fit</span></h2>
              <p>{data.text}</p>
            </>
          ) : (
            <>
              <h2 id="agent-title">AI Space Fit Agent <span className="beta">BETA</span></h2>
              <p>Опишите вещи — рассчитаем нужную площадь и найдём ближайшие подходящие места</p>
            </>
          )}
        </div>
        {(isResult || isClarify) && (
          <button className="btn btn--outline btn--sm modal__edit" onClick={() => setStep('form')}>
            <Pencil size={16} /> <span>Изменить данные</span>
          </button>
        )}
        <button className="modal__close modal__close--inline" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      </div>

      <div className="modal__body" ref={bodyRef}>
        {isResult ? (
          <Results result={result} onOpen={(id) => { onClose(); navigate(`/listing/${id}`) }} />
        ) : isClarify ? (
          <>
            <ClarifyStep
              result={result}
              clarification={clarification}
              setClarification={setClarification}
              onSubmit={() => calculate({ extraClarification: clarification })}
              onSkip={() => setStep('result')}
              loading={loading}
              slow={slow}
            />
            {error && <p className="agent__error" role="alert">{error}</p>}
          </>
        ) : (
          <>
            <AgentForm data={data} setData={setData} onSubmit={() => calculate()} loading={loading} slow={slow} />
            {error && <p className="agent__error" role="alert">{error}</p>}
          </>
        )}
      </div>
    </Modal>
  )
}
