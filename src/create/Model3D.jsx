import { Suspense, useEffect, useRef, useState } from 'react'
import { AlertTriangle, BrainCircuit, Check, Loader2, RefreshCw, Rotate3d, ScanEye, Wand2 } from 'lucide-react'
import { generateRoom, photoKeyOf, STAGES } from '../ml/generateRoom'
import { analyzePhoto } from '../ml/photoAnalysis'
import Storage3DModal, { StorageViewer, ViewerFallback } from '../three/Storage3DModal'
import { MIN_PHOTOS } from './listingForm'
import { formKeyOf } from './listingApi'

export { formKeyOf }

export function modelState(f) {
  const m = f.model3d
  if (!m) return 'none'
  if (m.photoKey !== photoKeyOf(f) || m.formKey !== formKeyOf(f)) return 'stale'
  return 'ready'
}

const fmt = (n) => String(+n.toFixed(2)).replace('.', ',')

 
export function usePhotoQuality(photos, setPhotos) {
  const busy = useRef(new Set())
  useEffect(() => {
    photos.forEach((p) => {
      if (p.status !== 'done' || !p.url || p.quality || busy.current.has(p.id)) return
      busy.current.add(p.id)
      analyzePhoto(p.url)
        .then((a) => setPhotos((list) => list.map((x) => (x.id === p.id ? { ...x, quality: { issues: a.issues, score: a.score } } : x))))
        .catch(() => {})
        .finally(() => busy.current.delete(p.id))
    })
  }, [photos, setPhotos])
}

export function QualityBadge({ q }) {
  if (!q) return null
  return q.issues.length
    ? <span className="pq pq--warn" title="Автоматическая проверка качества фото"><AlertTriangle size={12} /> {q.issues.join(' · ')}</span>
    : <span className="pq pq--ok" title="Автоматическая проверка качества фото"><Check size={12} strokeWidth={3} /> Хорошее фото</span>
}

export function Model3DPanel({ f, set, error, prepare }) {
  const [stage, setStage] = useState(-1)
  const [open, setOpen] = useState(false)
  const [fail, setFail] = useState(null)
  const abort = useRef(null)
  const ready = f.photos.filter((p) => p.status === 'done' && p.url).length
  const uploading = f.photos.some((p) => p.status === 'uploading')
  const state = modelState(f)
  const m = f.model3d
  const missing = !f.type || !(Number(String(f.area).replace(',', '.')) > 0)

  useEffect(() => () => abort.current?.abort(), [])

  const run = async () => {
    abort.current?.abort()
    const ctrl = new AbortController()
    abort.current = ctrl
    setFail(null)
    setStage(0)
    try {
      const listingId = await prepare()
      const res = await generateRoom(f, { listingId, onStage: setStage, signal: ctrl.signal })
      if (ctrl.signal.aborted) return
      await new Promise((r) => setTimeout(r, 450))
      set({ model3d: { ...res, photoKey: photoKeyOf(f), formKey: formKeyOf(f) } })
    } catch (e) {
      if (!ctrl.signal.aborted) setFail(e.message)
    } finally {
      if (!ctrl.signal.aborted) setStage(-1)
    }
  }

  const busy = stage >= 0
  const disabled = busy || uploading || ready < MIN_PHOTOS || missing

  return (
    <section className={`panel wpanel m3d ${error ? 'is-error' : ''}`}>
      <div className="m3d__head">
        <span className="m3d__icon"><Rotate3d size={22} /></span>
        <div>
          <h2>3D-модель помещения</h2>
          <p className="panel__sub">ИИ построит 3D по вашим фото. Арендаторы увидят помещение изнутри и смогут «примерить» свои вещи — такие объявления выбирают чаще.</p>
        </div>
        {state === 'ready' && <span className="soft-pill soft-pill--green"><Check size={13} /> Готово</span>}
      </div>

      {busy && (
        <ol className="m3d__stages" aria-live="polite">
          {STAGES.map((s, i) => (
            <li key={s} className={i < stage ? 'is-done' : i === stage ? 'is-active' : ''}>
              {i < stage ? <Check size={15} strokeWidth={3} /> : i === stage ? <Loader2 size={15} className="spin" /> : <span className="m3d__dot" />}
              {s}
            </li>
          ))}
        </ol>
      )}

      {!busy && state === 'none' && (
        <div className="m3d__empty">
          <button type="button" className="btn btn--gradient btn--lg" onClick={run} disabled={disabled}>
            <Wand2 size={19} /> Сгенерировать 3D
          </button>
          <small>
            {missing ? 'Сначала укажите тип и площадь на шаге 1'
              : uploading ? 'Дождитесь окончания загрузки фото'
                : ready < MIN_PHOTOS ? `Загрузите минимум ${MIN_PHOTOS} фото — сейчас ${ready}`
                  : 'Займёт 5–15 секунд. После этого объявление можно отправить на публикацию.'}
          </small>
        </div>
      )}

      {!busy && state === 'stale' && (
        <div className="m3d__stale">
          <AlertTriangle size={18} />
          <span>Фото или размеры изменились — обновите 3D-модель перед публикацией</span>
          <button type="button" className="btn btn--primary btn--sm" onClick={run} disabled={disabled}><RefreshCw size={16} /> Обновить 3D</button>
        </div>
      )}

      {!busy && m && (
        <div className="m3d__result">
          <div className="m3d__preview">
            <Suspense fallback={<ViewerFallback />}>
              <StorageViewer key={m.createdAt} room={m.room} initialItems={m.fixtures} editable={false} compact />
            </Suspense>
          </div>
          <div className="m3d__info">
            <span className={`m3d__source m3d__source--${m.source}`}>
              {m.source === 'ai' ? <><BrainCircuit size={14} /> Распознано ИИ · {m.model}</> : <><ScanEye size={14} /> Построено по анализу фото</>}
            </span>
            {m.summary && <p className="m3d__summary">{m.summary}</p>}
            {m.source === 'cv' && <p className="m3d__note">Цвета и материалы определены компьютерным зрением в браузере{m.aiError === 'no_key' ? '. Добавьте GEMINI_API_KEY на сервере API, чтобы ИИ распознавал вход, стеллажи и материалы.' : '. ИИ сейчас недоступен — можно перегенерировать позже.'}</p>}
            {m.version && <small className="m3d__note">Версия модели {m.version}</small>}
            <dl className="m3d__dims">
              <div><dt>Ширина</dt><dd>{fmt(m.room.width)} м</dd></div>
              <div><dt>Глубина</dt><dd>{fmt(m.room.depth)} м</dd></div>
              <div><dt>Высота</dt><dd>{fmt(m.room.height)} м</dd></div>
            </dl>
            {m.seen?.length > 0 && <div className="m3d__seen">{m.seen.map((s) => <span key={s} className="fchip">{s}</span>)}</div>}
            <div className="m3d__actions">
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setOpen(true)}><Rotate3d size={16} /> Открыть 3D</button>
              <button type="button" className="btn btn--outline btn--sm" onClick={run} disabled={disabled}><RefreshCw size={16} /> Заново</button>
            </div>
          </div>
        </div>
      )}

      {fail && <small className="ffield__error">Не удалось построить модель: {fail}</small>}
      {error && !busy && <small className="ffield__error">{error}</small>}

      {m && (
        <Storage3DModal
          open={open}
          onClose={() => setOpen(false)}
          room={m.room}
          initialItems={m.fixtures}
          title="Так арендаторы увидят ваше помещение в 3D"
          subtitle="Попробуйте добавить вещи — так же сделают арендаторы, чтобы проверить, всё ли поместится."
        />
      )}
    </section>
  )
}
