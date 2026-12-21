import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, BrainCircuit, Check, Clock, Eye, Loader2, Rotate3d, ScanEye, ShieldCheck, X } from 'lucide-react'
import { CornerOrnament } from '../components/Ornament'
import { useToast } from '../components/Toast'
import { listingsApi as api } from '../api/listings'
import { formatPrice } from '../app/spaceFit'
import { typeOf } from '../create/listingForm'
import Storage3DModal from '../three/Storage3DModal'

const TABS = [
  { id: 'moderation', label: 'На проверке' },
  { id: 'published', label: 'Опубликованные' },
  { id: 'rejected', label: 'Отклонённые' },
]

const since = (iso) => {
  if (!iso) return ''
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000))
  return m < 60 ? `${m} мин назад` : `${Math.round(m / 60)} ч назад`
}

function QueueItem({ l, reasons, onDecided }) {
  const toast = useToast()
  const [open3d, setOpen3d] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [picked, setPicked] = useState([])
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const f = l.form
  const m = l.model3d

  const decide = async (decision) => {
    setBusy(true)
    try {
      await api.decideModeration(l.id, decision === 'approve' ? { decision } : { decision, reasons: picked, comment })
      toast(decision === 'approve' ? `«${f.title}» опубликовано` : `«${f.title}» отклонено`)
      onDecided()
    } catch (err) {
      toast(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="panel modq">
      <div className="modq__head">
        <div>
          <h3>{f.title}</h3>
          <p>{typeOf(f.type)?.tag || 'Помещение'} · {f.area} м²{f.height ? ` · потолок ${f.height} м` : ''} · {f.price ? formatPrice(f.price) : '—'} ₸ / мес</p>
          <p>{[f.city, f.district].filter(Boolean).join(', ')}{f.address ? ` · ${f.address}` : ''}</p>
          <small>{[l.owner?.name ? `Владелец: ${l.owner.name}` : '', f.owner, f.phone, l.submittedAt ? `отправлено ${since(l.submittedAt)}` : ''].filter(Boolean).join(' · ')}</small>
        </div>
        <Link to={`/listing/${l.id}${l.status === 'published' ? '' : '?preview=moderator'}`} className="btn btn--outline btn--sm"><Eye size={16} /> Карточка</Link>
      </div>

      <ul className="modq__photos">
        {l.photos.length > 0 ? (
          l.photos.map((p) => (
            <li key={p.mediaId}><a href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt="" loading="lazy" />{p.isCover && <span>Обложка</span>}</a></li>
          ))
        ) : l.coverUrl ? (
          <li key="cover"><a href={l.coverUrl} target="_blank" rel="noreferrer"><img src={l.coverUrl} alt="" loading="lazy" /><span>Обложка</span></a></li>
        ) : null}
      </ul>

      <div className="modq__model">
        {m ? (
          <>
            <span className={`m3d__source m3d__source--${m.source}`}>
              {m.source === 'ai' ? <><BrainCircuit size={14} /> ИИ · {m.model}</> : <><ScanEye size={14} /> Локальный анализ фото</>}
            </span>
            <span>Версия {m.version} · {m.room.width}×{m.room.depth}×{m.room.height} м · стеллажей: {m.fixtures.filter((x) => x.id === 'shelf').length}</span>
            {m.stale && <span className="mstatus mstatus--red"><AlertTriangle size={13} /> Модель устарела</span>}
            <button type="button" className="btn btn--primary btn--xs" onClick={() => setOpen3d(true)}><Rotate3d size={15} /> Открыть 3D</button>
          </>
        ) : <span className="mstatus mstatus--red"><AlertTriangle size={13} /> Нет 3D-модели</span>}
      </div>

      {l.moderation && l.status !== 'moderation' && (
        <p className="mcard__muted">{l.moderation.decision === 'approved' ? 'Одобрено' : 'Отклонено'} · {l.moderation.moderator}{l.moderation.reasons.length ? ` · ${l.moderation.reasons.join(', ')}` : ''}{l.moderation.comment ? ` · ${l.moderation.comment}` : ''}</p>
      )}

      {l.status === 'moderation' && (
        rejecting ? (
          <div className="modq__reject">
            <b>Причины отклонения</b>
            <div className="modq__reasons">
              {reasons.map((r) => (
                <button key={r} type="button" className={`fchip ${picked.includes(r) ? 'is-active' : ''}`} aria-pressed={picked.includes(r)} onClick={() => setPicked((x) => (x.includes(r) ? x.filter((y) => y !== r) : [...x, r]))}>{r}</button>
              ))}
            </div>
            <textarea className="input" rows={3} placeholder="Комментарий для владельца: что исправить" value={comment} onChange={(e) => setComment(e.target.value)} />
            <div className="mcard__actions">
              <button type="button" className="btn btn--danger btn--sm" disabled={busy || (!picked.length && comment.trim().length < 5)} onClick={() => decide('reject')}><X size={16} /> Отклонить</button>
              <button type="button" className="btn btn--outline btn--sm" onClick={() => setRejecting(false)}>Отмена</button>
            </div>
          </div>
        ) : (
          <div className="mcard__actions">
            <button type="button" className="btn btn--primary btn--sm" disabled={busy || !m || m.stale} onClick={() => decide('approve')}><Check size={16} /> Одобрить и опубликовать</button>
            <button type="button" className="btn btn--outline btn--sm" disabled={busy} onClick={() => setRejecting(true)}><X size={16} /> Отклонить…</button>
          </div>
        )
      )}

      {m && (
        <Storage3DModal open={open3d} onClose={() => setOpen3d(false)} room={m.room} initialItems={m.fixtures} editable={false}
          title={`3D: ${f.title}`} subtitle={`Сверьте модель с фото владельца. Версия ${m.version}.`} />
      )}
    </article>
  )
}

export default function ModerationPage() {
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])
  const [tab, setTab] = useState('moderation')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    try {
      setData(await api.getModerationQueue(tab))
      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }, [tab])

  useEffect(() => {
    setData(null)
    load()
    const t = setInterval(load, 20000)
    return () => clearInterval(t)
  }, [load])

  return (
    <div className="page pattern-bg">
      <CornerOrnament className="page-corner page-corner--left" />
      <CornerOrnament className="page-corner page-corner--right" />
      <div className="container page__inner">
        <div className="profile__head">
          <div>
            <h1><ShieldCheck size={26} /> Модерация объявлений</h1>
            <p>Проверьте фото, адрес, цену и 3D-модель. Отклоняйте с причиной — владелец увидит её в «Моих объявлениях».</p>
          </div>
        </div>
        <div className="subtabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-active' : ''} onClick={() => setTab(t.id)}>
              {t.label}{tab === t.id && data ? <span>{data.listings.length}</span> : null}
            </button>
          ))}
        </div>
        {error && <p className="ffield__error">{error}</p>}
        {!data && !error && <p className="wizard__loading"><Loader2 size={20} className="spin" /> Загружаем очередь…</p>}
        {data && data.listings.length === 0 && <p className="result__empty"><Clock size={18} /> Здесь пока пусто.</p>}
        <div className="modq__list">
          {data?.listings.map((l) => <QueueItem key={l.id} l={l} reasons={data.reasons} onDecided={load} />)}
        </div>
      </div>
    </div>
  )
}
