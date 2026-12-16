import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronRight, Loader2, Save, Send } from 'lucide-react'
import { CornerOrnament } from '../components/Ornament'
import { useToast } from '../components/useToast'
import { useStore } from '../app/store'
import { listingsApi as api } from '../api/listings'
import { hasAccessToken } from '../api/client'
import {
  emptyForm, filled, firstStepWithErrors, STEPS, step1Fields, step2Fields, validate,
} from './listingForm'
import { formFromServer, toPatch } from './listingApi'
import { Hint, PhotoTips, Preview, StepBasics, StepContacts, StepModel, StepPhotos, StepReview } from './Steps'

const HINTS = [
  'Объявления с указанным типом помещения и условиями доступа получают в 2,3 раза больше заявок — AI-ассистент показывает их арендаторам первыми.',
  'Номер телефона проверяется по SMS. Владельцы с подтверждённым номером получают бейдж «Проверенный владелец» и больше доверия арендаторов.',
]
const NEXT_LABELS = ['Далее: Контакты', 'Далее: Фото и 3D', 'Далее: Проверка']

function ago(ts, now) {
  const m = Math.floor((now - ts) / 60000)
  if (m < 1) return 'только что'
  return `${m} мин назад`
}

function Stepper({ step, maxStep, onGo }) {
  return (
    <ol className="wsteps">
      {STEPS.map((s, i) => {
        const state = i < step ? 'done' : i === step ? 'current' : 'todo'
        const reachable = i <= maxStep && i !== step
        return (
          <li key={s} className={`wsteps__item is-${state}`}>
            <button type="button" disabled={!reachable} onClick={() => onGo(i)} aria-current={i === step ? 'step' : undefined}>
              <span className="wsteps__dot">{state === 'done' ? <Check size={17} strokeWidth={3} /> : i + 1}</span>
              <span className="wsteps__text"><small>Шаг {i + 1}/4</small><b>{s}</b></span>
            </button>
          </li>
        )
      })}
      <li className="wsteps__caption" aria-hidden="true">Шаг {step + 1} из 4 · {STEPS[step]}</li>
    </ol>
  )
}

export default function CreateListingPage() {
  const { user } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const editId = params.get('edit')
  const sourceId = editId || params.get('draft')

  const [loading, setLoading] = useState(!!sourceId)
  const [form, setForm] = useState(() => emptyForm(user))
  const [step, setStep] = useState(0)
  const [maxStep, setMaxStep] = useState(0)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('draft')
  const [savedAt, setSavedAt] = useState(null)
  const [saveError, setSaveError] = useState(null)
  const [now, setNow] = useState(Date.now)
  const [sending, setSending] = useState(false)
  const touched = useRef(false)
  const idRef = useRef(sourceId)
  const formRef = useRef(form)
  const stepRef = useRef(step)
  const creating = useRef(null)
  const saveChain = useRef(Promise.resolve())
  const saveTimer = useRef(null)
  const isEdit = !!editId
  const locked = status === 'moderation'

  useEffect(() => { formRef.current = form }, [form])
  useEffect(() => { stepRef.current = step }, [step])

  // Resume a draft (or open a listing for editing) from the server — survives reloads and devices.
  useEffect(() => {
    if (!sourceId) return
    let active = true
    api.getOwnerListing(sourceId)
      .then(({ listing }) => {
        if (!active) return
        const f = formFromServer(listing, user)
        const resumeStep = editId ? 0 : Math.min(listing.check?.firstStep ?? 0, listing.currentStep || 0)
        setForm(f)
        formRef.current = f
        setStep(resumeStep)
        setMaxStep(editId ? 3 : Math.max(resumeStep, listing.currentStep || 0))
        setStatus(listing.status)
      })
      .catch((err) => {
        if (!active) return
        toast(err.status === 404 ? 'Объявление не найдено' : err.message)
        navigate('/profile?tab=listings', { replace: true })
      })
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [sourceId, editId, user, toast, navigate])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step])

  /** Creates the server draft once; later calls reuse it. Keeps the id in the URL for reloads. */
  const ensureDraft = useCallback(async () => {
    if (idRef.current) return idRef.current
    if (!creating.current) {
      creating.current = api.createListing(toPatch(formRef.current, stepRef.current)).then(({ listing }) => {
        idRef.current = listing.id
        setStatus(listing.status)
        setSavedAt(Date.now())
        window.history.replaceState(window.history.state, '', `/create?draft=${listing.id}`)
        return listing.id
      }).finally(() => { creating.current = null })
    }
    return creating.current
  }, [])

  /** Saves the latest form; calls are chained so PATCHes never overtake each other. */
  const saveNow = useCallback(() => {
    clearTimeout(saveTimer.current)
    const run = async () => {
      const id = await ensureDraft()
      const { listing } = await api.updateListing(id, toPatch(formRef.current, stepRef.current))
      setStatus(listing.status)
      setSavedAt(Date.now())
      setSaveError(null)
      return listing
    }
    const p = saveChain.current.then(run, run)
    saveChain.current = p.catch((err) => { setSaveError(err.message) })
    return p
  }, [ensureDraft])

  const set = (patch) => {
    touched.current = true
    setForm((f) => ({ ...f, ...patch }))
    setErrors((e) => {
      const n = { ...e }
      Object.keys(patch).forEach((k) => delete n[k])
      return n
    })
  }
  const setPhotos = useCallback((fn) => {
    touched.current = true
    setForm((f) => ({ ...f, photos: typeof fn === 'function' ? fn(f.photos) : fn }))
    setErrors((e) => ({ ...e, photos: undefined }))
  }, [])

  const uploadPhoto = useCallback(async (blob, name, replaceMediaId) => {
    const listingId = await ensureDraft()
    const res = await api.uploadMedia(blob, { scope: 'listing', listingId, replaceMediaId, name })
    if (res.listingStatus) setStatus(res.listingStatus)
    return res.media
  }, [ensureDraft])

  const deletePhoto = useCallback(async (mediaId) => {
    try {
      await api.deleteMedia(mediaId)
    } catch (err) {
      if (err.status !== 404) toast(`Не удалось удалить фото: ${err.message}`)
    }
  }, [toast])

  /** Used by the 3D panel: the server builds the model from what is saved, so flush first. */
  const prepareForModel = useCallback(async () => {
    const listing = await saveNow()
    return listing.id
  }, [saveNow])

  // Autosave
  useEffect(() => {
    if (loading || locked || !touched.current) return
    const f = form
    if (!idRef.current && !f.title.trim() && !f.address.trim() && !f.type && !f.photos.length) return
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => { void saveNow() }, 800)
    return () => clearTimeout(saveTimer.current)
  }, [form, step, loading, locked, saveNow])

  const goTo = (s) => {
    setErrors({})
    touched.current = true
    setStep(s)
  }

  const next = () => {
    const e = validate(step, form)
    setErrors(e)
    if (Object.keys(e).length) {
      toast('Заполните отмеченные поля')
      return
    }
    const n = step + 1
    touched.current = true
    setStep(n)
    setMaxStep((m) => Math.max(m, n))
  }

  const submit = async () => {
    const firstBad = firstStepWithErrors(form)
    if (firstBad < 3) {
      goTo(firstBad)
      setErrors(validate(firstBad, form))
      toast('Проверьте данные на этом шаге')
      return
    }
    const e = validate(3, form)
    setErrors(e)
    if (Object.keys(e).length) return
    setSending(true)
    try {
      await saveNow()
      const { listing } = await api.submitListing(idRef.current, true)
      setStatus(listing.status)
      navigate('/create/done', { replace: true, state: { id: listing.id } })
    } catch (err) {
      const d = err.details
      if (d && typeof d.step === 'number') {
        goTo(d.step)
        setErrors(d.errors || {})
      }
      toast(err.message || 'Не удалось отправить на модерацию')
    } finally {
      setSending(false)
    }
  }

  const saveAndExit = async () => {
    if (touched.current && !locked && (idRef.current || form.title.trim() || form.type || form.address.trim())) {
      try {
        await saveNow()
        toast(isEdit ? 'Изменения сохранены — отправьте объявление на модерацию' : 'Черновик сохранён в «Моих объявлениях»')
      } catch (err) {
        toast(err.message)
        return
      }
    }
    navigate('/profile?tab=listings')
  }

  if (loading) {
    return (
      <div className="page pattern-bg wizard">
        <div className="container page__inner"><p className="wizard__loading"><Loader2 size={20} className="spin" /> Загружаем черновик…</p></div>
      </div>
    )
  }

  const counter = step === 0
    ? `Заполнено ${filled(step1Fields(form))} из 10 полей`
    : step === 1 ? `Заполнено ${filled(step2Fields(form))} из 6 полей` : null

  return (
    <div className="page pattern-bg wizard">
      <CornerOrnament className="page-corner page-corner--left" />
      <CornerOrnament className="page-corner page-corner--right" />
      <div className="container page__inner">
        <nav className="crumbs" aria-label="Навигация">
          <Link to="/profile?tab=listings" className="crumbs__back"><ArrowLeft size={16} /> Мои объявления</Link>
          <ChevronRight size={15} />
          <b>{isEdit ? 'Редактирование' : 'Новое объявление'}</b>
        </nav>
        <div className="wizard__head">
          <h1>{isEdit ? 'Редактирование объявления' : 'Добавление помещения'}</h1>
          <div className="wizard__save">
            {saveError
              ? <span className="saved saved--error"><AlertTriangle size={15} /> Не сохранено: {saveError}</span>
              : isEdit && !savedAt
                ? <span className="saved">После изменений объявление снова пройдёт модерацию</span>
                : savedAt && <span className="saved"><Check size={15} /> Черновик сохранён · {ago(savedAt, now)}</span>}
            <button className="btn btn--outline btn--sm" onClick={saveAndExit}><Save size={16} /> Сохранить и выйти</button>
          </div>
        </div>

        {!hasAccessToken() && <div className="info-banner info-banner--left"><AlertTriangle size={19} /><div><b>Нужен вход через API</b><p>Черновики, фото и 3D сохраняются на сервере. Войдите в аккаунт заново, чтобы продолжить.</p></div></div>}
        {locked && <div className="info-banner info-banner--left"><AlertTriangle size={19} /><div><b>Объявление на модерации</b><p>Редактирование станет доступно после проверки.</p></div></div>}

        <Stepper step={step} maxStep={maxStep} onGo={goTo} />

        {step < 2 && (
          <div className="wizard__grid">
            {step === 0 ? <StepBasics f={form} set={set} errors={errors} /> : <StepContacts f={form} set={set} errors={errors} userPhone={user.phone} />}
            <aside className="wizard__side">
              <Preview f={form} />
              <Hint>{HINTS[step]}</Hint>
            </aside>
          </div>
        )}
        {step === 2 && (
          <div className="wizard__grid wizard__grid--photos">
            <div className="wizard__stack">
              <StepPhotos f={form} setPhotos={setPhotos} errors={errors} uploadPhoto={uploadPhoto} deletePhoto={deletePhoto} />
              <StepModel f={form} set={set} errors={errors} prepare={prepareForModel} />
            </div>
            <PhotoTips />
          </div>
        )}
        {step === 3 && <StepReview f={form} set={set} goTo={goTo} errors={errors} />}
      </div>

      <div className="wbar">
        <div className="container wbar__inner">
          <button className="btn btn--outline" disabled={step === 0} onClick={() => goTo(step - 1)}><ArrowLeft size={18} /> Назад</button>
          <div className="wbar__right">
            {counter && <span className="wbar__count">{counter}</span>}
            {step < 3 && <button className="btn btn--outline" disabled={locked} onClick={() => { saveNow().then(() => toast('Черновик сохранён'), (err) => toast(err.message)) }}><Save size={18} /> <span>Сохранить черновик</span></button>}
            {step < 3 ? (
              <button className="btn btn--primary" onClick={next}>{NEXT_LABELS[step]} <ArrowRight size={18} /></button>
            ) : (
              <button className="btn btn--primary" onClick={submit} disabled={sending || locked || !form.confirm}>
                {sending ? <><Loader2 size={18} className="spin" /> Отправляем…</> : <><Send size={18} /> Отправить на модерацию</>}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
