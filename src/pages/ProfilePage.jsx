import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, Archive, Check, CheckCheck, ChevronDown, ChevronUp, Clock, Eye, FileText, Heart, Image as ImageIcon,
  Inbox, KeyRound, MapPin, MessageSquare, MoreHorizontal, Pencil, Plus, RotateCcw, Search, Star, Trash2,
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
import { fetchFavorites } from '../api/favorites'
import { mapCardDtoToListing } from '../search/mappers'
import { listingsApi } from '../api/listings'
import ReviewModal from './ReviewModal'
import {
  daysBetween, daysLabel, details, downloadReceipt, fmtDate, getListing, initialsOf, LISTING_STATUSES,
  rentalStatus, todayIso,
} from './rentalData'

const TABS = [
  { id: 'rentals', label: 'Мои аренды', Icon: () => <Icon name="box" size={18} /> },
  { id: 'listings', label: 'Мои объявления', Icon: () => <Icon name="garage" size={18} /> },
  { id: 'favorites', label: 'Избранное', Icon: () => <Heart size={18} /> },
]

function RentalCard({ r, onMessage, onRate }) {
  const navigate = useNavigate()
  const listing = getListing(r.listingId)
  const d = details(listing)
  const status = rentalStatus(r)
  const total = daysBetween(r.start, r.end)
  const left = Math.max(0, daysBetween(todayIso(), r.end))
  const progress = status === 'active' ? 1 - left / total : 0

  return (
    <article className="rcard">
      <Link to={`/listing/${d.id}`} className="rcard__img"><img src={d.img} alt={d.title} /></Link>
      <div className="rcard__body">
        <div className="rcard__badges">
          {status === 'active' && <span className="rstatus rstatus--active"><KeyRound size={13} /> Активная аренда</span>}
          {status === 'upcoming' && <span className="rstatus rstatus--active"><Clock size={13} /> Начнётся {fmtDate(r.start)}</span>}
          {status === 'done' && <span className="rstatus"><CheckCheck size={13} /> Аренда завершена</span>}
          <span className="rcard__no">№ {r.id}</span>
        </div>
        <h3><Link to={`/listing/${d.id}`}>{d.title}</Link></h3>
        <p className="rcard__addr"><MapPin size={15} /> {d.address} · <b>владелец {d.owner.short}</b></p>

        <div className="rcard__facts">
          <div><small>Срок аренды</small><b>{status === 'done' ? `${fmtDate(r.start).slice(0, 5)} – ${fmtDate(r.end)}` : `до ${fmtDate(r.end)}`}</b></div>
          <div><small>Оплачено</small><b>{formatPrice(r.paid)} ₸</b></div>
          {status !== 'done' && (
            <div className="rcard__left">
              <small>{status === 'upcoming' ? 'Код доступа' : 'До окончания'} <span>{status === 'upcoming' ? r.code : daysLabel(left)}</span></small>
              {status === 'active' && <span className="bar"><i style={{ width: `${Math.max(4, progress * 100)}%` }} /></span>}
            </div>
          )}
        </div>

        {status === 'done' && (
          <button className={`rate-banner ${r.rating ? 'is-done' : ''}`} onClick={() => !r.rating && onRate(r, 0)} disabled={!!r.rating}>
            <span className="rate-banner__stars">
              {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={17} className={n <= r.rating ? 'is-on' : ''} />)}
            </span>
            {r.rating ? `Спасибо! Ваша оценка — ${r.rating} из 5` : 'Аренда завершена — оцените её, это поможет другим арендаторам'}
          </button>
        )}

        <div className="rcard__actions">
          {status === 'done' ? (
            <>
              {!r.rating && <button className="btn btn--primary btn--sm" onClick={() => onRate(r, 0)}><Star size={17} /> Оценить аренду</button>}
              <button className="btn btn--outline btn--sm" onClick={() => downloadReceipt(r, listing)}><FileText size={17} /> Квитанция</button>
              <button className="btn btn--outline btn--sm" onClick={() => navigate(`/listing/${d.id}`)}><RotateCcw size={17} /> Арендовать снова</button>
            </>
          ) : (
            <>
              <button className="btn btn--primary btn--sm" onClick={() => navigate(`/checkout/${d.id}?start=${r.end}&months=1`)}><RotateCcw size={17} /> Продлить аренду</button>
              <button className="btn btn--outline btn--sm" onClick={() => downloadReceipt(r, listing)}><FileText size={17} /> Квитанция</button>
              <button className="btn btn--outline btn--sm" onClick={() => onMessage(r)}><MessageSquare size={17} /> Написать владельцу</button>
            </>
          )}
        </div>
      </div>
    </article>
  )
}

function RentalsTab() {
  const { rentals, updateRental } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [reviewing, setReviewing] = useState(() => rentals.find((r) => r.id === params.get('review') && !r.rating) || null)
  const order = { upcoming: 0, active: 1, done: 2 }
  const sorted = [...rentals].sort((a, b) => order[rentalStatus(a)] - order[rentalStatus(b)] || b.start.localeCompare(a.start))

  if (!rentals.length) {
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
        <RentalCard key={r.id} r={r} onMessage={(x) => navigate(`/messages?listing=${x.listingId}&booked=1`)} onRate={(rental) => setReviewing(rental)} />
      ))}
      <ReviewModal
        key={reviewing?.id}
        rental={reviewing}
        onClose={() => { setReviewing(null); if (params.get('review')) setParams({ tab: 'rentals' }, { replace: true }) }}
        onSubmit={async ({ stars, likes, text }) => {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(reviewing.id))
          if (hasAccessToken() && isUuid) {
            try {
              await createReview({
                rentalId: reviewing.id,
                rating: stars,
                tags: likes,
                text: text?.trim() || undefined,
              })
            } catch (err) {
              toast(err?.code === 'REVIEW_ALREADY_EXISTS' ? 'Отзыв по этой аренде уже оставлен' : 'Не удалось отправить отзыв на сервер')
              return
            }
          }
          updateRental(reviewing.id, { rating: stars })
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
  const { rentals, liked, myListings } = useStore()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'rentals'

  const counts = { rentals: rentals.length, listings: myListings.length, favorites: liked.length }
  const navigate = useNavigate()
  const addListing = () => navigate('/create')

  const cta = !counts[tab] ? null : {
    rentals: <Link to="/search" className="btn btn--outline"><Search size={18} /> Найти склад</Link>,
    listings: <button className="btn btn--primary" onClick={addListing}><Plus size={18} /> Добавить склад</button>,
    favorites: <Link to="/search" className="btn btn--outline"><Search size={18} /> Открыть каталог</Link>,
  }[tab]

  return (
    <ProfileShell>
      <div className="profile__head">
        <div>
          <h1>Мой профиль</h1>
          <p>Аренды, ваши объявления и избранное — в одном месте</p>
        </div>
        {cta}
      </div>

      <div className="ptabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-active' : ''} onClick={() => setParams({ tab: t.id }, { replace: true })}>
            <t.Icon /> {t.label} <span>{counts[t.id]}</span>
          </button>
        ))}
      </div>

      {tab === 'rentals' && <RentalsTab />}
      {tab === 'listings' && <ListingsTab onAdd={addListing} />}
      {tab === 'favorites' && <FavoritesTab />}
    </ProfileShell>
  )
}
