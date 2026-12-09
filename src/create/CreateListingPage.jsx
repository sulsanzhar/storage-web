import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ChevronRight, Loader2, Save, Send } from 'lucide-react'
import { CornerOrnament } from '../components/Ornament'
import { useToast } from '../components/Toast'
import { useStore } from '../app/store'
import { nowTime } from '../pages/chatData'
import {
  emptyForm, filled, firstStepWithErrors, metaLine, PRESETS, STEPS, step1Fields, step2Fields, validate,
} from './listingForm'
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
  const { user, myListings, setMyListings, setNotifications } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const editId = params.get('edit')
  const draftParam = params.get('draft')

  const init = useMemo(() => {
    const base = emptyForm(user)
    const sourceId = editId || draftParam
    const item = sourceId && myListings.find((m) => m.id === sourceId)
    if (!item) return { form: base, id: null, step: 0 }
    const form = { ...base, ...(item.form || PRESETS[item.id] || {}), confirm: false }
    return { form, id: item.id, step: editId ? 0 : Math.min(firstStepWithErrors(form), item.step || 0) }
  }, [editId, draftParam])

  const [form, setForm] = useState(init.form)
  const [step, setStep] = useState(init.step)
  const [maxStep, setMaxStep] = useState(editId ? 3 : init.step)
  const [errors, setErrors] = useState({})
  const [draftId, setDraftId] = useState(init.id)
  const [savedAt, setSavedAt] = useState(null)
  const [now, setNow] = useState(Date.now())
  const [sending, setSending] = useState(false)
  const touched = useRef(false)
  const isEdit = !!editId && !!init.id

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step])

  const set = (patch) => {
    touched.current = true
    setForm((f) => ({ ...f, ...patch }))
    setErrors((e) => {
      const n = { ...e }
      Object.keys(patch).forEach((k) => delete n[k])
      return n
    })
  }
  const setPhotos = (fn) => {
    touched.current = true
    setForm((f) => ({ ...f, photos: typeof fn === 'function' ? fn(f.photos) : fn }))
    setErrors((e) => ({ ...e, photos: undefined }))
  }

  const draftItem = (id) => {
    const photos = form.photos.filter((p) => p.status === 'done')
    return {
      id,
      status: 'draft',
      title: form.title.trim() || 'Новое объявление без названия',
      meta: `Последнее изменение: сегодня, ${nowTime()} · ${photos.length ? `${photos.length} фото` : 'фото не добавлены'}`,
      img: photos[0]?.url || null,
      step: Math.min(step, 3),
      steps: 4,
      next: STEPS[Math.min(step, 3)],
      form: { ...form, photos: photos },
    }
  }

  const saveDraft = () => {
    if (isEdit) return null
    const id = draftId || `d${Date.now()}`
    const item = draftItem(id)
    setMyListings((all) => (all.some((m) => m.id === id) ? all.map((m) => (m.id === id ? item : m)) : [item, ...all]))
    setDraftId(id)
    setSavedAt(Date.now())
    return id
  }

  useEffect(() => {
    if (isEdit || !touched.current) return
    if (!form.title.trim() && !form.address.trim() && !form.type) return
    const t = setTimeout(saveDraft, 1000)
    return () => clearTimeout(t)
  }, [form, step])

  const goTo = (s) => {
    setErrors({})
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
    setStep(n)
    setMaxStep((m) => Math.max(m, n))
  }

  const submit = () => {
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
    setTimeout(() => {
      const id = draftId || `l${Date.now()}`
      const photos = form.photos.filter((p) => p.status === 'done')
      const item = {
        id,
        status: 'moderation',
        title: form.title.trim(),
        meta: metaLine(form),
        img: photos[0]?.url || null,
        sentAt: Date.now(),
        sentAgo: 'только что',
        progress: 0.05,
        has3d: !!form.model3d,
        form: { ...form, photos, confirm: false },
      }
      setMyListings((all) => (all.some((m) => m.id === id) ? all.map((m) => (m.id === id ? item : m)) : [item, ...all]))
      setNotifications((all) => [{
        id: `nm${Date.now()}`, kind: 'moderation', cat: 'listings', day: 'today', time: nowTime(), unread: true,
        title: `Объявление «${item.title}» отправлено на модерацию`,
        text: 'Обычно проверка занимает 30–40 минут',
        action: { label: 'Мои объявления', to: '/profile?tab=listings' },
      }, ...all])
      navigate('/create/done', { replace: true, state: { id } })
    }, 900)
  }

  const saveAndExit = () => {
    if (isEdit) {
      navigate('/profile?tab=listings')
      return
    }
    saveDraft()
    toast('Черновик сохранён в «Моих объявлениях»')
    navigate('/profile?tab=listings')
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
            {isEdit
              ? <span className="saved">После изменений объявление снова пройдёт модерацию</span>
              : savedAt && <span className="saved"><Check size={15} /> Черновик сохранён · {ago(savedAt, now)}</span>}
            <button className="btn btn--outline btn--sm" onClick={saveAndExit}><Save size={16} /> {isEdit ? 'Выйти без сохранения' : 'Сохранить черновик и выйти'}</button>
          </div>
        </div>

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
              <StepPhotos f={form} setPhotos={setPhotos} errors={errors} />
              <StepModel f={form} set={set} errors={errors} />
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
            {!isEdit && step < 3 && <button className="btn btn--outline" onClick={() => { saveDraft(); toast('Черновик сохранён') }}><Save size={18} /> <span>Сохранить черновик</span></button>}
            {step < 3 ? (
              <button className="btn btn--primary" onClick={next}>{NEXT_LABELS[step]} <ArrowRight size={18} /></button>
            ) : (
              <button className="btn btn--primary" onClick={submit} disabled={sending || !form.confirm}>
                {sending ? <><Loader2 size={18} className="spin" /> Отправляем…</> : <><Send size={18} /> Отправить на модерацию</>}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
