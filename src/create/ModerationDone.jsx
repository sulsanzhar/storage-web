import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, Clock, Eye, Image as ImageIcon, Info, Loader2, Plus } from 'lucide-react'
import { CornerOrnament } from '../components/Ornament'
import { listingsApi as api } from '../api/listings'
import { cardFromServer } from './listingApi'

const REVIEW_MIN = 35

const fmtTime = (ts) => {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function ModerationDone() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const [now, setNow] = useState(Date.now())
  const [item, setItem] = useState(undefined)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (!state?.id) return
    let active = true
    api.getOwnerListing(state.id)
      .then(({ listing }) => active && setItem(cardFromServer(listing)))
      .catch(() => active && setItem(null))
    return () => { active = false }
  }, [state?.id])

  if (!state?.id || item === null) return <Navigate to="/profile?tab=listings" replace />
  if (!item) return <div className="page page--center pattern-bg"><p className="wizard__loading"><Loader2 size={20} className="spin" /> Загружаем…</p></div>
  if (item.status === 'published') return <Navigate to={`/listing/${item.id}`} replace />
  const left = Math.max(1, REVIEW_MIN - Math.floor((now - (item.sentAt || now)) / 60000))

  const stages = [
    { state: 'done', title: 'Черновик', sub: 'заполнено 4/4' },
    { state: 'done', title: 'Проверка владельцем', sub: `сегодня, ${fmtTime(item.sentAt || now)}` },
    { state: 'current', title: 'На модерации', sub: '≈ 30–40 мин' },
    { state: 'todo', title: 'Опубликован', sub: 'появится в поиске' },
  ]

  return (
    <div className="page page--center pattern-bg">
      <CornerOrnament className="page-corner page-corner--left" />
      <CornerOrnament className="page-corner page-corner--right" />
      <div className="container page__inner">
        <div className="success modsent">
          <span className="success__icon success__icon--amber"><Clock size={36} /></span>
          <h1>Объявление отправлено на модерацию</h1>
          <p className="success__sub">Обычно проверка занимает 30–40 минут. Мы пришлём уведомление в колокольчик и SMS, когда объявление будет опубликовано.</p>

          <ol className="modsteps">
            {stages.map((s) => (
              <li key={s.title} className={`is-${s.state}`}>
                <span className="modsteps__dot">{s.state === 'done' ? <Check size={17} strokeWidth={3} /> : s.state === 'current' ? <Clock size={17} /> : <Eye size={16} />}</span>
                <b>{s.title}</b>
                <small>{s.sub}</small>
              </li>
            ))}
          </ol>

          <div className="success__item">
            {item.img ? <img src={item.img} alt="" /> : <span className="success__noimg"><ImageIcon size={22} /></span>}
            <div>
              <strong>{item.title}</strong>
              <small>{item.meta}</small>
            </div>
            <div className="modsent__state">
              <span className="mstatus mstatus--amber"><Clock size={13} /> На модерации</span>
              <small>осталось ≈ {left} мин</small>
            </div>
          </div>

          <div className="info-banner info-banner--left">
            <Info size={19} />
            <div>
              <b>Если модератор найдёт нарушения</b>
              <p>Объявление получит статус «Отклонён» с причиной. Исправьте его кнопкой «Редактировать» и отправьте повторно.</p>
            </div>
          </div>

          <div className="success__actions">
            <button className="btn btn--outline" onClick={() => navigate('/create')}><Plus size={18} /> Добавить ещё помещение</button>
            <Link to="/profile?tab=listings" className="btn btn--primary">Перейти в Мои объявления <ArrowRight size={18} /></Link>
          </div>
        </div>
      </div>
    </div>
  )
}
