import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, Archive, Camera, Check, CheckCheck, ChevronDown, ChevronUp, Clock, Eye, FileText, Heart, Image as ImageIcon,
  Inbox, KeyRound, MapPin, MessageSquare, MoreHorizontal, Pencil, Plus, RotateCcw, Search, ShieldCheck, Star, Trash2,
} from 'lucide-react'
import Icon from '../components/Icon'
import { useToast } from '../components/Toast'
import useClickOutside from '../components/useClickOutside'
import { formatPrice } from '../app/spaceFit'
import { useStore } from '../app/store'
import { LISTINGS } from '../search/listings'
import { ListingCard } from '../search/ListingCard'
import ProfileShell, { EmptyState } from './ProfileShell'
import ConfirmModal from './ConfirmModal'
import { createReview } from '../api/catalog'
import { hasAccessToken } from '../api/client'
import { useI18n } from '../i18n'
import { fetchFavorites } from '../api/favorites'
import { decideBooking, fetchMyRentals, fetchOwnerBookingRequests, fetchRentalReceipt, isUuid } from '../api/rentals'
import place1 from '../assets/place-1.jpg'
import { mapCardDtoToListing } from '../search/mappers'
import { listingsApi } from '../api/listings'
import ReviewModal from './ReviewModal'
import { ContractModal, HandoverModal } from '../shield/ShieldModals'
import { getHandover } from '../shield/shieldStorage'
import '../shield/shield.css'
import {
  daysBetween, daysLabel, details, downloadReceipt, fmtDate, getListing, initialsOf, LISTING_STATUSES,
  rentalStatus, todayIso,
} from './rentalData'

const TABS = [
  { id: 'rentals', labelKey: 'profile.myRentals', Icon: () => <Icon name="box" size={18} /> },
  { id: 'listings', labelKey: 'profile.myListings', Icon: () => <Icon name="garage" size={18} /> },
  { id: 'favorites', labelKey: 'profile.favorites', Icon: () => <Heart size={18} /> },
]

function RentalCard({ r, handover, onMessage, onRate, onDownload, onContract, onHandover }) {
  const navigate = useNavigate()
  const isRemote = Boolean(r.isRemote || r.startDate || r.listingTitle)
  const listing = isRemote ? null : getListing(r.listingId)
  const d = isRemote
    ? {
        id: r.listingId,
        title: r.listingTitle || 'Помещение для хранения',
        img: r.listingCoverUrl || place1,
        address: r.listingAddress || 'Алматы',
        owner: { short: r.ownerContact?.name || 'Владелец' },
      }
    : details(listing)

  const start = isRemote ? (r.startDate || r.start) : r.start
  const end = isRemote ? (r.endDate || r.end) : r.end
  const status = isRemote
    ? (r.completed ? 'done' : r.status === 'UPCOMING' ? 'upcoming' : 'active')
    : rentalStatus({ ...r, start, end })
  const paid = isRemote ? (r.paidAmount ?? r.paid ?? 0) : r.paid
  const code = isRemote ? (r.accessCode || r.code || '—') : r.code
  const rating = isRemote ? (r.review?.rating || 0) : r.rating

  const total = Math.max(1, daysBetween(start, end))
  const left = Math.max(0, daysBetween(todayIso(), end))
  const progress = status === 'active' ? 1 - left / total : 0

  return (
    <article className="rcard">
      <Link to={`/listing/${d.id}`} className="rcard__img"><img src={d.img} alt={d.title} /></Link>
      <div className="rcard__body">
        <div className="rcard__badges">
          {status === 'active' && <span className="rstatus rstatus--active"><KeyRound size={13} /> Активная аренда</span>}
          {status === 'upcoming' && <span className="rstatus rstatus--active"><Clock size={13} /> Начнётся {fmtDate(start)}</span>}
          {status === 'done' && <span className="rstatus"><CheckCheck size={13} /> Аренда завершена</span>}
          <span className="rcard__no">№ {String(r.id).slice(0, 8)}</span>
        </div>
        <h3><Link to={`/listing/${d.id}`}>{d.title}</Link></h3>
        <p className="rcard__addr"><MapPin size={15} /> {d.address} · <b>владелец {d.owner.short}</b></p>

        <div className="rcard__facts">
          <div><small>Срок аренды</small><b>{status === 'done' ? `${fmtDate(start).slice(0, 5)} – ${fmtDate(end)}` : `до ${fmtDate(end)}`}</b></div>
          <div><small>Оплачено</small><b>{formatPrice(paid)} ₸</b></div>
          {status !== 'done' && (
            <div className="rcard__left">
              <small>{status === 'upcoming' ? 'Код доступа' : 'До окончания'} <span>{status === 'upcoming' ? code : daysLabel(left)}</span></small>
              {status === 'active' && <span className="bar"><i style={{ width: `${Math.max(4, progress * 100)}%` }} /></span>}
            </div>
          )}
        </div>

        {status === 'done' && (
          <button className={`rate-banner ${rating ? 'is-done' : ''}`} onClick={() => !rating && onRate(r, 0)} disabled={!!rating}>
            <span className="rate-banner__stars">
              {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={17} className={n <= rating ? 'is-on' : ''} />)}
            </span>
            {rating ? `Спасибо! Ваша оценка — ${rating} из 5` : 'Аренда завершена — оцените её, это поможет другим арендаторам'}
          </button>
        )}

        <div className="shield-mini">
          <ShieldCheck size={15} />
          <span>
            {handover
              ? <><strong>Storage Shield активен</strong> · {handover.actNumber}</>
              : <><strong>Storage Shield до 500 000 ₸</strong> · сделайте фото-акт при заезде</>}
          </span>
          <button type="button" onClick={() => onHandover(r, d)}>
            {handover ? 'Открыть фото-акт' : 'Сделать фото-акт'}
          </button>
        </div>
        {handover?.photos?.length > 0 && (
          <div className="shield-photos">
            {handover.photos.map((p, i) => <img key={i} src={typeof p === 'string' ? p : p.url} alt={`Акт ${i + 1}`} />)}
          </div>
        )}

        <div className="rcard__actions">
          {status === 'done' ? (
            <>
              {!rating && <button className="btn btn--primary btn--sm" onClick={() => onRate(r, 0)}><Star size={17} /> Оценить аренду</button>}
              <button className="btn btn--outline btn--sm" onClick={() => onDownload(r, listing)}><FileText size={17} /> Квитанция</button>
              <button className="btn btn--outline btn--sm" onClick={() => onContract(r, d)}><ShieldCheck size={17} /> Договор</button>
              <button className="btn btn--outline btn--sm" onClick={() => navigate(`/listing/${d.id}`)}><RotateCcw size={17} /> Арендовать снова</button>
            </>
          ) : (
            <>
              <button className="btn btn--primary btn--sm" onClick={() => navigate(`/checkout/${d.id}?start=${end}&months=1`)}><RotateCcw size={17} /> Продлить аренду</button>
              <button className="btn btn--outline btn--sm" onClick={() => onHandover(r, d)}><Camera size={17} /> Фото-акт</button>
              <button className="btn btn--outline btn--sm" onClick={() => onContract(r, d)}><ShieldCheck size={17} /> Договор</button>
              <button className="btn btn--outline btn--sm" onClick={() => onDownload(r, listing)}><FileText size={17} /> Квитанция</button>
              <button className="btn btn--outline btn--sm" onClick={() => onMessage(r)}><MessageSquare size={17} /> Написать владельцу</button>
            </>
          )}
        </div>
      </div>
    </article>
  )
}

function RentalsTab() {
  const { user, rentals, updateRental } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [remoteRentals, setRemoteRentals] = useState(null)
  const [handoverTick, setHandoverTick] = useState(0)
  const [handoverCtx, setHandoverCtx] = useState(null)
  const [contractCtx, setContractCtx] = useState(null)

  useEffect(() => {
    if (!hasAccessToken()) return
    let active = true
    fetchMyRentals()
      .then((items) => {
        if (active) setRemoteRentals(items.map((x) => ({ ...x, isRemote: true })))
      })
      .catch(() => {})
    return () => { active = false }
  }, [])

  const source = remoteRentals || rentals
  const [reviewing, setReviewing] = useState(() => source.find((r) => r.id === params.get('review') && !(r.review?.rating || r.rating)) || null)
  const order = { upcoming: 0, active: 1, done: 2 }
  const statusOf = (r) => (r.isRemote ? (r.completed ? 'done' : r.status === 'UPCOMING' ? 'upcoming' : 'active') : rentalStatus(r))
  const startOf = (r) => (r.isRemote ? r.startDate : r.start)
  const sorted = [...source].sort((a, b) => order[statusOf(a)] - order[statusOf(b)] || startOf(b).localeCompare(startOf(a)))

  const handleDownload = async (r, listing) => {
    if (r.isRemote) {
      try {
        const rec = await fetchRentalReceipt(r.id)
        const url = URL.createObjectURL(new Blob([rec.textContent], { type: 'text/plain;charset=utf-8' }))
        const a = document.createElement('a')
        a.href = url
        a.download = `kvitanciya-${rec.receiptNumber}.txt`
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      } catch {
        toast('Не удалось скачать квитанцию')
      }
      return
    }
    downloadReceipt(r, listing)
  }

  if (!source.length) {
    return (
      <EmptyState
        icon={<Icon name="box" size={28} />}
        title="У вас пока нет активных аренд"
        text="Найдите гараж, кладовую или бокс рядом с домом — бронирование занимает пару минут."
        action={<Link to="/search" className="btn btn--primary btn--sm"><Search size={17} /> Найти склад</Link>}
      />
    )
  }

  return (
    <div className="rlist">
      {sorted.map((r) => (
        <RentalCard
          key={`${r.id}-${handoverTick}`}
          r={r}
          handover={getHandover(r.id)}
          onMessage={(x) => navigate(`/messages?listing=${x.listingId}&booked=1`)}
          onRate={(rental) => setReviewing(rental)}
          onDownload={handleDownload}
          onContract={(rental, d) => {
            const isRem = Boolean(rental.isRemote)
            setContractCtx({
              id: rental.id,
              listing: { title: d.title, address: d.address },
              owner: { name: d.owner?.short || 'Владелец' },
              tenant: { fio: user?.name || '—', iin: 'подтверждён при оплате', phone: user?.phone || '—' },
              start: fmtDate(isRem ? rental.startDate : rental.start),
              end: fmtDate(isRem ? rental.endDate : rental.end),
              months: rental.months || 1,
              total: isRem ? rental.paidAmount : rental.paid,
            })
          }}
          onHandover={(rental, d) => setHandoverCtx({ rental, d })}
        />
      ))}
      <HandoverModal
        open={!!handoverCtx}
        onClose={() => setHandoverCtx(null)}
        rentalId={handoverCtx?.rental?.id}
        listingTitle={handoverCtx?.d?.title || ''}
        initialData={handoverCtx ? getHandover(handoverCtx.rental.id) : null}
        onSaved={() => {
          setHandoverTick((t) => t + 1)
          toast('Фото-акт зафиксирован — Storage Shield активен')
        }}
      />
      <ContractModal
        open={!!contractCtx}
        onClose={() => setContractCtx(null)}
        data={contractCtx}
      />
      <ReviewModal
        key={reviewing?.id}
        rental={reviewing}
        onClose={() => { setReviewing(null); if (params.get('review')) setParams({ tab: 'rentals' }, { replace: true }) }}
        onSubmit={async ({ stars, likes, text, files = [] }) => {
          if (hasAccessToken() && isUuid(reviewing.id)) {
            try {
              const photoMediaIds = []
              for (const file of files.slice(0, 3)) {
                const uploaded = await listingsApi.uploadMedia(file, { purpose: 'review' })
                const mediaId = uploaded?.media?.mediaId || uploaded?.mediaId
                if (mediaId) photoMediaIds.push(mediaId)
              }
              const created = await createReview({
                rentalId: reviewing.id,
                rating: stars,
                tags: likes,
                text: text?.trim() || undefined,
                photoMediaIds: photoMediaIds.length ? photoMediaIds : undefined,
              })
              if (remoteRentals) {
                setRemoteRentals((all) => all.map((x) => (x.id === reviewing.id ? { ...x, review: { id: created.id, rating: stars }, canReview: false } : x)))
              }
            } catch (err) {
              toast(err?.code === 'REVIEW_ALREADY_EXISTS' ? 'Отзыв по этой аренде уже оставлен' : 'Не удалось отправить отзыв на сервер')
              return
            }
          } else {
            updateRental(reviewing.id, { rating: stars })
          }
          setReviewing(null)
          toast('Спасибо! Отзыв опубликован на странице склада')
        }}
      />
    </div>
  )
}

function minutesAgo(ts) {
  const m = Math.floor((Date.now() - ts) / 60000)
  return m < 1 ? 'только что' : `${m} мин назад`
}

function MoreMenu({ items }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, open, close)
  return (
    <div className="more" ref={ref}>
      <button className="more__btn" aria-label="Ещё действия" aria-expanded={open} onClick={() => setOpen(!open)}><MoreHorizontal size={20} /></button>
      {open && (
        <div className="pop pop--more" role="menu">
          {items.map((it) => (
            <button key={it.label} role="menuitem" className={it.danger ? 'pop__danger' : ''} onClick={() => { close(); it.onClick() }}>
              <it.Icon size={16} /> {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const STATUS_BADGE = {
  published: { cls: 'green', Icon: Check, label: 'Опубликован · Активен' },
  moderation: { cls: 'amber', Icon: Clock, label: 'На модерации' },
  draft: { cls: 'gray', Icon: Pencil, label: 'Черновик' },
  rejected: { cls: 'red', Icon: AlertTriangle, label: 'Отклонён' },
  rented: { cls: 'blue', Icon: KeyRound, label: 'Сдан' },
  hidden: { cls: 'gray', Icon: Archive, label: 'Снят с публикации' },
}

function MyListingCard({ m, onUpdate, onAction, onDelete }) {
  const toast = useToast()
  const navigate = useNavigate()
  const tenantChat = { m5: 'c2' }[m.id]
  const previewUrl = m.raw ? `/listing/${m.id}?preview=owner` : null
  const [showReq, setShowReq] = useState(false)
  const [showReason, setShowReason] = useState(true)
  const [confirm, setConfirm] = useState(false)
  const badge = STATUS_BADGE[m.status]

  const answer = (q, ok) => {
    onUpdate(m.id, { requests: m.requests.filter((x) => x.id !== q.id) })
    toast(ok ? `Заявка ${q.name} принята` : `Заявка ${q.name} отклонена`)
  }

  const menu = [
    m.listingId && { label: 'Открыть объявление', Icon: Eye, onClick: () => navigate(`/listing/${m.listingId}`) },
    m.status !== 'moderation' && { label: 'Редактировать', Icon: Pencil, onClick: () => navigate(m.status === 'draft' ? `/create?draft=${m.id}` : `/create?edit=${m.id}`) },
    m.status !== 'rented' && { label: 'Удалить', Icon: Trash2, danger: true, onClick: () => setConfirm(true) },
  ].filter(Boolean)

  return (
    <article className={`mcard ${m.status === 'rejected' ? 'mcard--rejected' : ''}`}>
      <div className="mcard__top">
        <div className="mcard__img">{m.img ? <img src={m.img} alt="" /> : <ImageIcon size={28} />}</div>
        <div className="mcard__info">
          <span className={`mstatus mstatus--${badge.cls}`}><badge.Icon size={13} /> {badge.label}</span>
          <h3>{m.title}</h3>
          <p>{m.meta}</p>
        </div>
        <MoreMenu items={menu} />
      </div>

      {m.status === 'published' && (
        <>
          <p className="mcard__stats"><span><Eye size={16} /> {m.views} просмотров</span><span><Heart size={16} /> {m.favs} в избранном</span></p>
          {m.requests.length > 0 ? (
            <div className="req">
              <div className="req__head">
                <Inbox size={20} />
                <div>
                  <b>Входящие заявки на бронь: {m.requests.length}</b>
                  <small>{m.requests[0].name} · {m.requests[0].text} · {m.requests[0].note}</small>
                </div>
                <button className="btn btn--primary btn--xs" onClick={() => setShowReq(!showReq)}>{showReq ? 'Скрыть' : 'Смотреть заявки'}</button>
              </div>
              {showReq && (
                <ul className="req__list">
                  {m.requests.map((q) => (
                    <li key={q.id}>
                      <span className="avatar avatar--xs">{initialsOf(q.name)}</span>
                      <span><b>{q.name}</b><small>{q.text}</small></span>
                      <button className="btn btn--primary btn--xs" onClick={() => answer(q, true)}>Принять</button>
                      <button className="btn btn--outline btn--xs" onClick={() => answer(q, false)}>Отклонить</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : <p className="req req--empty"><Inbox size={18} /> Новых заявок нет</p>}
          <div className="mcard__actions">
            <button className="btn btn--outline btn--sm" onClick={() => navigate(`/create?edit=${m.id}`)}><Pencil size={16} /> Редактировать</button>
            <button className="btn btn--outline btn--sm" onClick={() => onAction(m, 'hide', 'Объявление снято с публикации')}><Archive size={16} /> Снять с публикации</button>
          </div>
        </>
      )}

      {m.status === 'hidden' && (
        <div className="mcard__actions">
          <button className="btn btn--primary btn--sm" onClick={() => onAction(m, 'publish', 'Объявление снова опубликовано')}><RotateCcw size={16} /> Опубликовать снова</button>
          {previewUrl && <button className="btn btn--outline btn--sm" onClick={() => navigate(previewUrl)}><Eye size={16} /> Предпросмотр</button>}
        </div>
      )}

      {m.status === 'moderation' && (
        <>
          <div className="mod">
            <span className="mod__label"><Clock size={16} /> Проверка ≈ 30–40 мин</span>
            <small>отправлено {m.sentAt ? minutesAgo(m.sentAt) : m.sentAgo}</small>
          </div>
          <span className="bar bar--amber"><i style={{ width: `${(m.sentAt ? Math.min(0.95, 0.05 + (Date.now() - m.sentAt) / 2100000) : m.progress) * 100}%` }} /></span>
          <p className="mcard__muted">Пока идёт проверка, редактирование недоступно</p>
          <div className="mcard__actions">
            <button className="btn btn--outline btn--sm" onClick={() => (previewUrl ? navigate(previewUrl) : toast('Превью: так объявление увидят арендаторы после проверки'))}><Eye size={16} /> Смотреть превью</button>
          </div>
        </>
      )}

      {m.status === 'draft' && (
        <>
          <div className="mod mod--draft"><b>Заполнено {m.step} из {m.steps} шагов</b><small>Дальше: {m.next}</small></div>
          {m.wasPublished && <p className="mcard__muted">Объявление изменено после публикации — отправьте его на модерацию повторно</p>}
          {m.modelStale && <p className="mcard__muted"><AlertTriangle size={14} /> Фото или размеры изменились — обновите 3D-модель</p>}
          <span className="bar"><i style={{ width: `${(m.step / m.steps) * 100}%` }} /></span>
          <div className="mcard__actions">
            <button className="btn btn--primary btn--sm" onClick={() => navigate(`/create?draft=${m.id}`)}><Pencil size={16} /> Продолжить заполнение</button>
            {previewUrl && m.step >= 2 && <button className="btn btn--outline btn--sm" onClick={() => navigate(previewUrl)}><Eye size={16} /> Предпросмотр</button>}
            <button className="btn btn--danger btn--sm" onClick={() => setConfirm(true)}><Trash2 size={16} /> Удалить черновик</button>
          </div>
        </>
      )}

      {m.status === 'rented' && (
        <div className="tenant">
          <span className="avatar avatar--violet">{initialsOf(m.tenant)}</span>
          <span><b>{m.tenant}</b><small>{m.until ? <>Арендует до {fmtDate(m.until)} · осталось {daysLabel(Math.max(0, daysBetween(todayIso(), m.until)))}</> : 'Аренда без даты окончания'}</small></span>
          <button className="btn btn--outline btn--sm" onClick={() => navigate(`/messages?chat=${tenantChat}`)}><MessageSquare size={16} /> Написать</button>
        </div>
      )}

      {m.status === 'rejected' && (
        <>
          <div className="reason">
            <button className="reason__head" onClick={() => setShowReason(!showReason)} aria-expanded={showReason}>
              <span><AlertTriangle size={17} /> Причина отклонения</span>
              <span className="reason__toggle">{showReason ? <>Скрыть <ChevronUp size={15} /></> : <>Показать <ChevronDown size={15} /></>}</span>
            </button>
            {showReason && (
              <>
                {m.reasons.length > 0 && <div className="reason__tags">{m.reasons.map((r) => <span key={r}>{r}</span>)}</div>}
                {m.comment && <p>{m.comment}</p>}
                <small>{m.moderator}</small>
              </>
            )}
          </div>
          <div className="mcard__actions">
            <button className="btn btn--primary btn--sm" onClick={() => navigate(`/create?edit=${m.id}`)}><Pencil size={16} /> Редактировать</button>
            <button className="btn btn--danger btn--sm" onClick={() => setConfirm(true)}><Trash2 size={16} /> Удалить</button>
          </div>
        </>
      )}

      <ConfirmModal
        open={confirm}
        title={m.status === 'draft' ? 'Удалить черновик?' : 'Удалить объявление?'}
        text={`«${m.title}» — ${m.status === 'draft' ? 'заполненные данные' : 'объявление, фото и статистика'} будут удалены без возможности восстановления.`}
        confirmLabel={m.status === 'draft' ? 'Удалить черновик' : 'Удалить объявление'}
        onCancel={() => setConfirm(false)}
        onConfirm={() => { setConfirm(false); onDelete(m, m.status === 'draft' ? 'Черновик удалён' : 'Объявление удалено') }}
      />
    </article>
  )
}

function ListingsTab({ onAdd }) {
  const { myListings: items, setMyListings: setItems, myListingsReady, refreshMyListings } = useStore()
  const toast = useToast()
  const [filter, setFilter] = useState('all')
  const [serverRequests, setServerRequests] = useState([])

  useEffect(() => {
    if (!hasAccessToken()) return
    let active = true
    fetchOwnerBookingRequests()
      .then((reqs) => { if (active) setServerRequests(reqs || []) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  const handleServerDecision = async (req, approve) => {
    try {
      await decideBooking(req.id, approve ? 'APPROVE' : 'REJECT')
      setServerRequests((all) => all.filter((x) => x.id !== req.id))
      toast(approve ? `Заявка ${req.tenantName || 'арендатора'} принята` : `Заявка ${req.tenantName || 'арендатора'} отклонена`)
    } catch {
      toast('Не удалось обработать заявку')
    }
  }
  const count = (id) => (id === 'all' ? items.length : items.filter((m) => m.status === id).length)
  const list = filter === 'all' ? items : items.filter((m) => m.status === filter)
  // Requests are answered in Adylzhan's rentals module; here the card is only updated locally.
  const update = (id, patch) => setItems((all) => all.map((m) => (m.id === id ? { ...m, ...patch } : m)))
  // API listings (m.raw) go through Amirzhan's owner API; demo cards stay local.
  const act = async (m, action, okText) => {
    if (!m.raw) {
      update(m.id, { status: action === 'hide' ? 'hidden' : 'published' })
      toast(okText)
      return
    }
    try {
      await (action === 'hide' ? listingsApi.hideListing(m.id) : listingsApi.republishListing(m.id))
      toast(okText)
    } catch (err) {
      toast(err.message)
    }
    refreshMyListings()
  }
  const remove = async (m, okText) => {
    try {
      if (m.raw) await listingsApi.deleteListing(m.id)
      setItems((all) => all.filter((x) => x.id !== m.id))
      toast(okText)
    } catch (err) {
      toast(err.message)
      refreshMyListings()
    }
  }

  if (!myListingsReady) return <p className="result__empty">Загружаем объявления…</p>
  const cols = [list.filter((_, i) => i % 2 === 0), list.filter((_, i) => i % 2 === 1)]

  if (!items.length) {
    return (
      <EmptyState
        tone="green"
        icon={<Icon name="garage" size={28} />}
        title="Вы ещё не сдали ни одного склада"
        text="Пустой гараж или кладовая могут приносить доход. Объявление создаётся за 5 минут, проверка — 30–40 минут."
        action={<button className="btn btn--primary btn--sm" onClick={onAdd}><Plus size={17} /> Добавить помещение</button>}
      />
    )
  }

  return (
    <>
      {serverRequests.length > 0 && (
        <div className="req" style={{ marginBottom: 16 }}>
          <div className="req__head">
            <Inbox size={20} />
            <div>
              <b>Входящие заявки на бронь (сервер): {serverRequests.length}</b>
              <small>{serverRequests[0].listingTitle || 'Объект'} · {serverRequests[0].startDate} – {serverRequests[0].endDate}</small>
            </div>
          </div>
          <ul className="req__list">
            {serverRequests.map((q) => (
              <li key={q.id}>
                <span className="avatar avatar--xs">{initialsOf(q.tenantName || 'А Б')}</span>
                <span><b>{q.tenantName || 'Арендатор'}</b><small>{q.listingTitle} · {q.startDate} ({q.months} мес.)</small></span>
                {q.status === 'PENDING' ? (
                  <>
                    <button className="btn btn--primary btn--xs" onClick={() => handleServerDecision(q, true)}>Принять</button>
                    <button className="btn btn--outline btn--xs" onClick={() => handleServerDecision(q, false)}>Отклонить</button>
                  </>
                ) : (
                  <small>Ожидает оплаты</small>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="subtabs" role="tablist">
        {LISTING_STATUSES.map((s) => (
          <button key={s.id} role="tab" aria-selected={filter === s.id} className={filter === s.id ? 'is-active' : ''} onClick={() => setFilter(s.id)}>
            {s.label} <span>{count(s.id)}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="result__empty">В этом разделе пока нет объявлений.</p>
      ) : (
        <div className="mgrid">
          {cols.map((col, i) => (
            <div key={i} className="mgrid__col">
              {col.map((m) => <MyListingCard key={m.id} m={m} onUpdate={update} onAction={act} onDelete={remove} />)}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function FavoritesTab() {
  const { liked, toggleLike } = useStore()
  const navigate = useNavigate()
  const [serverItems, setServerItems] = useState(null)

  useEffect(() => {
    if (!hasAccessToken()) return
    let active = true
    fetchFavorites({ page: 1, limit: 50 })
      .then((res) => {
        if (active) setServerItems((res?.items || []).map(mapCardDtoToListing))
      })
      .catch(() => {})
    return () => { active = false }
  }, [liked.length])

  const items = serverItems
    ? serverItems.filter((item) => liked.includes(item.id))
    : liked.map((id) => LISTINGS.find((l) => l.id === id)).filter(Boolean)

  if (!items.length) {
    return (
      <EmptyState
        tone="red"
        icon={<Heart size={28} />}
        title="В избранном пока пусто"
        text="Нажмите на сердечко на карточке склада в каталоге — он появится здесь."
        action={<Link to="/search" className="btn btn--primary btn--sm"><Search size={17} /> Открыть каталог</Link>}
      />
    )
  }
  return (
    <div className="fgrid">
      {items.map((l) => (
        <ListingCard key={l.id} l={l} liked onLike={toggleLike} selected={false} onSelect={() => navigate(`/listing/${l.id}`)} onOpen={() => navigate(`/listing/${l.id}`)} fair={l.fair} />
      ))}
    </div>
  )
}

export default function ProfilePage() {
  const { t } = useI18n()
  const { rentals, liked, myListings } = useStore()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((tb) => tb.id === params.get('tab')) ? params.get('tab') : 'rentals'

  const counts = { rentals: rentals.length, listings: myListings.length, favorites: liked.length }
  const navigate = useNavigate()
  const addListing = () => navigate('/create')

  const cta = !counts[tab] ? null : {
    rentals: <Link to="/search" className="btn btn--outline"><Search size={18} /> {t('apphero.submit')}</Link>,
    listings: <button className="btn btn--primary" onClick={addListing}><Plus size={18} /> {t('owners.cta')}</button>,
    favorites: <Link to="/search" className="btn btn--outline"><Search size={18} /> {t('popular.all')}</Link>,
  }[tab]

  return (
    <ProfileShell>
      <div className="profile__head">
        <div>
          <h1>{t('profile.myProfile')}</h1>
          <p>{t('profile.myRentals')} · {t('profile.myListings')} · {t('profile.favorites')}</p>
        </div>
        {cta}
      </div>

      <div className="ptabs" role="tablist">
        {TABS.map((tb) => (
          <button key={tb.id} role="tab" aria-selected={tab === tb.id} className={tab === tb.id ? 'is-active' : ''} onClick={() => setParams({ tab: tb.id }, { replace: true })}>
            <tb.Icon /> {t(tb.labelKey)} <span>{counts[tb.id]}</span>
          </button>
        ))}
      </div>

      {tab === 'rentals' && <RentalsTab />}
      {tab === 'listings' && <ListingsTab onAdd={addListing} />}
      {tab === 'favorites' && <FavoritesTab />}
    </ProfileShell>
  )
}
