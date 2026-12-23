import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowUpDown, Calendar, Check, ChevronLeft, ChevronRight, Clock, Droplets, Eye, Flame, Heart, LayoutGrid,
  Loader2, MapPin, MessageSquare, Navigation, Plug, Rotate3d, Scan, Share2, ShieldCheck, Sparkles, Star, Sun, Video, X, Zap, Car,
} from 'lucide-react'
import Icon from '../components/Icon'
import Modal from '../components/Modal'
import { CornerOrnament } from '../components/Ornament'
import { useToast } from '../components/Toast'
import { formatPrice } from '../app/spaceFit'
import { useStore } from '../app/store'
import { fetchListingDetail, fetchListingReviews, fetchSimilarListings } from '../api/catalog'
import { mapCardDtoToListing, mapDetailDtoToView } from '../search/mappers'
import { fmtDate, monthsLabel, plural, quote, TERMS, tomorrowIso } from './rentalData'
import Storage3DModal from '../three/Storage3DModal'
import { ContractModal, RulesModal } from '../shield/ShieldModals'
import '../shield/shield.css'
import { listingsApi } from '../api/listings'
import { useI18n } from '../i18n'

const REVIEW_FORMS = ['отзыв', 'отзыва', 'отзывов']

const TAG_ICONS = {
  'Доступ 24/7': Clock, Видеонаблюдение: Video, Охрана: ShieldCheck, Отопление: Flame, 'Розетка 220V': Plug,
  'Грузовой лифт': ArrowUpDown, 'Сухое помещение': Sun, 'Подъезд для авто': Car,
}
const SPEC_ICONS = { area: Scan, height: ArrowUpDown, gate: null, power: Zap }

function Gallery({ photos, title, on3d }) {
  const [open, setOpen] = useState(null)
  const go = (d) => setOpen((i) => (i + d + photos.length) % photos.length)

  return (
    <>
      <div className="gallery">
        <button className="gallery__main" onClick={() => setOpen(0)}>
          <img src={photos[0]} alt={title} />
          <span className="gallery__count"><LayoutGrid size={14} /> {photos.length} фото · смотреть все</span>
        </button>
        <button className="view3d-btn view3d-btn--lg" onClick={on3d}><Rotate3d size={18} /> Смотреть 3D</button>
        {photos.slice(1, 5).map((src, i) => (
          <button key={i} className="gallery__thumb" onClick={() => setOpen(i + 1)}>
            <img src={src} alt={`${title}, фото ${i + 2}`} />
            {i === 3 && photos.length > 5 && <span className="gallery__more">+{photos.length - 5} фото</span>}
          </button>
        ))}
      </div>
      <Modal open={open !== null} onClose={() => setOpen(null)} labelledBy="lb-title" className="lightbox">
        <h2 id="lb-title" className="sr-only">{title}</h2>
        <button className="modal__close" onClick={() => setOpen(null)} aria-label="Закрыть"><X size={18} /></button>
        {open !== null && (
          <>
            <img src={photos[open]} alt={`${title}, фото ${open + 1}`} />
            <button className="lightbox__nav lightbox__nav--prev" onClick={() => go(-1)} aria-label="Предыдущее фото"><ChevronLeft size={22} /></button>
            <button className="lightbox__nav lightbox__nav--next" onClick={() => go(1)} aria-label="Следующее фото"><ChevronRight size={22} /></button>
            <span className="lightbox__counter">{open + 1} / {photos.length}</span>
          </>
        )}
      </Modal>
    </>
  )
}

export default function ListingPage() {
  const { t, tr } = useI18n()
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  // ?preview=owner|moderator — draft / on-moderation listing (Amirzhan's preview endpoints)
  const preview = searchParams.get('preview')
  const navigate = useNavigate()
  const toast = useToast()
  const { user, liked, toggleLike, requireAuth } = useStore()
  const [start, setStart] = useState(tomorrowIso())
  const [months, setMonths] = useState(3)
  const [open3d, setOpen3d] = useState(false)
  const [openRules, setOpenRules] = useState(false)
  const [openContract, setOpenContract] = useState(false)

  const [detail, setDetail] = useState(null)
  const [alike, setAlike] = useState([])
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setNotFound(false)

    const detailRequest = preview === 'moderator'
      ? listingsApi.getModerationPreview(id)
      : preview
        ? listingsApi.getOwnerPreview(id)
        : fetchListingDetail(id, { signal: controller.signal })
    Promise.all([
      detailRequest,
      preview ? Promise.resolve([]) : fetchSimilarListings(id, { signal: controller.signal }).catch(() => []),
      preview ? Promise.resolve({ items: [] }) : fetchListingReviews(id, { page: 1, limit: 10 }, { signal: controller.signal }).catch(() => ({ items: [] })),
    ])
      .then(([detailDto, similarDtos, reviewsRes]) => {
        setDetail(mapDetailDtoToView(detailDto))
        setAlike(
          (similarDtos || []).map((item) => ({
            ...mapCardDtoToListing(item),
            matchPct: item.matchPct ?? 0,
          })),
        )
        setReviews(reviewsRes?.items || [])
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setNotFound(true)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id, preview])

  if (notFound) return <Navigate to={preview ? '/profile?tab=listings' : '/search'} replace />

  if (loading || !detail) {
    return (
      <div className="page pattern-bg">
        <div className="container page__inner" style={{ padding: '80px 0', textAlign: 'center' }}>
          <Loader2 size={28} className="spin text-blue" />
          <p style={{ marginTop: 12 }}>{t('listing.loading')}</p>
        </div>
      </div>
    )
  }

  const d = detail
  const q = quote(d.price, months)
  const isLiked = liked.includes(d.id)
  const isOwnListing = Boolean(user?.id && d.owner?.id && user.id === d.owner.id)
  const fair = d.fair

  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: d.fullTitle, url })
      else {
        await navigator.clipboard.writeText(url)
        toast('Ссылка на объявление скопирована')
      }
    } catch {
    }
  }

  const rent = () => {
    const target = `/checkout/${d.id}?start=${start}&months=${months}`
    if (!user && requireAuth) {
      requireAuth(target)
      return
    }
    navigate(target)
  }

  const messageOwner = () => {
    const target = `/messages?listing=${d.id}`
    if (!user && requireAuth) {
      requireAuth(target)
      return
    }
    navigate(target)
  }

  return (
    <div className="page pattern-bg">
      <CornerOrnament className="page-corner page-corner--left" />
      <CornerOrnament className="page-corner page-corner--right" />
      <div className="container page__inner">
        <div className="crumbs-row">
          <nav className="crumbs" aria-label="Навигация">
            <Link to="/search" className="crumbs__back"><ArrowLeft size={16} /> {t('apphero.submit')}</Link>
            <ChevronRight size={15} />
            <span>{tr(d.city)}</span>
            <ChevronRight size={15} />
            <b>{d.shortTitle}</b>
          </nav>
          <div className="crumbs-actions">
            <button className="btn btn--outline btn--sm" onClick={share}><Share2 size={16} /> {t('listing.share')}</button>
            <button className={`btn btn--outline btn--sm ${isLiked ? 'is-liked' : ''}`} onClick={() => toggleLike(d.id)} aria-pressed={isLiked}>
              <Heart size={16} /> {isLiked ? t('listing.inFav') : t('listing.toFav')}
            </button>
          </div>
        </div>

        {preview && (
          <div className="info-banner info-banner--left">
            <Eye size={19} />
            <div><b>Предпросмотр</b><p>Так объявление увидят арендаторы после модерации. Сейчас оно видно только владельцу и модераторам.</p></div>
          </div>
        )}

        <div className="detail">
          <div className="detail__main">
            <Gallery photos={d.photos} title={d.fullTitle} on3d={() => setOpen3d(true)} />

            <div className="detail__tags">
              <span className="dtag dtag--blue"><Icon name={d.icon} size={14} /> {tr(d.tag)}</span>
              {d.tags.slice(1).map((tg) => {
                const TIcon = TAG_ICONS[tg] || Droplets
                return <span key={tg} className={`dtag ${tg === 'Доступ 24/7' ? 'dtag--green' : ''}`}><TIcon size={14} /> {tr(tg)}</span>
              })}
            </div>
            <h1 className="detail__title">{d.fullTitle}</h1>
            <p className="detail__meta">
              <span><MapPin size={16} /> {d.fullAddress}</span>
              {d.km > 0 && <span className="tag-dark"><Navigation size={13} /> {d.km} км от вас</span>}
              <span className="detail__rating">
                <Star size={17} /> <b>{d.rating.toFixed(1)}</b> ({d.reviews} {plural(d.reviews, REVIEW_FORMS)}{d.isDemoStats ? ' · демо' : ''})
              </span>
            </p>

            <div className="specs">
              {d.specs.map((s) => {
                const SIcon = SPEC_ICONS[s.icon]
                return (
                  <div key={s.label} className="spec">
                    <span className="spec__icon">{SIcon ? <SIcon size={20} /> : <Icon name="garage" size={20} />}</span>
                    <span><small>{tr(s.label)}</small><b>{tr(s.value)}</b></span>
                  </div>
                )
              })}
            </div>

            <h2 className="detail__h2">{t('listing.desc')}</h2>
            <p className="detail__desc">{d.description}</p>

            <button className="tour3d" onClick={() => setOpen3d(true)}>
              <span className="tour3d__icon"><Rotate3d size={26} /></span>
              <span>
                <b>{t('listing.tourTitle')}</b>
                <small>{t('listing.tourSub')}</small>
              </span>
              <span className="btn btn--primary btn--sm">{t('listing.open3d')}</span>
            </button>

            <h2 className="detail__h2">{t('listing.reviews')}{reviews.length > 0 ? ` (${reviews.length})` : ''}</h2>
            {reviews.length > 0 ? (
              <div className="reviews-list" style={{ display: 'grid', gap: 12, marginTop: 12, marginBottom: 24 }}>
                {reviews.map((rev) => (
                  <article key={rev.id} style={{ background: '#fff', borderRadius: 14, padding: 16, border: '1px solid rgba(15,23,42,.08)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <strong>{rev.author?.firstName} {rev.author?.lastNameInitial ? `${rev.author.lastNameInitial}.` : ''}</strong>
                      <span className="detail__rating"><Star size={14} /> <b>{rev.rating}</b></span>
                    </div>
                    {rev.text && <p style={{ margin: 0, lineHeight: 1.55 }}>{rev.text}</p>}
                  </article>
                ))}
              </div>
            ) : (
              <p style={{ marginTop: 8, marginBottom: 24, color: 'var(--muted)', fontSize: 14.5 }}>
                {t('listing.noReviews')}
              </p>
            )}

            {alike.length > 0 && (
              <>
                <h2 className="detail__h2 ml-head"><Sparkles size={18} /> {t('listing.similar')} <small>{t('listing.similarSub')}</small></h2>
                <div className="alike">
                  {alike.map((l) => (
                    <Link key={l.id} to={`/listing/${l.id}`} className="alike__card">
                      <img src={l.img} alt="" loading="lazy" />
                      <span className="alike__match">{l.matchPct}% совпадение</span>
                      <b>{l.title}</b>
                      <small>{l.address} · {l.km} км</small>
                      <strong>{formatPrice(l.price)} ₸ <em>/ мес</em></strong>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>

          <aside className="detail__side">
            <div className="book">
              <div className="book__price">
                <p><strong>{formatPrice(d.price)} ₸</strong> / {t('common.month')}</p>
                {d.availableFrom && <span className="free-badge">{fmtDate(d.availableFrom).slice(0, 5)}</span>}
              </div>
              {fair && (
                <p
                  className={`ml-fair ml-fair--${fair.verdict}`}
                  title={`${formatPrice(fair.mae)} ₸`}
                >
                  <Sparkles size={14} /> {tr(fair.verdict === 'good' ? 'Выгодно' : fair.verdict === 'high' ? 'Выше рынка' : 'Рыночная цена')} · ML ~{formatPrice(fair.predicted)} ₸
                </p>
              )}
              <div className="book__fields" style={{ gridTemplateColumns: '1fr' }}>
                <label>
                  <span>{t('listing.start')}</span>
                  <span className="book__input">
                    <Calendar size={18} />
                    <input type="date" value={start} min={tomorrowIso()} onChange={(e) => e.target.value && setStart(e.target.value)} aria-label={t('listing.start')} />
                  </span>
                </label>
              </div>
              <div className="book__terms">
                {TERMS.map((trm) => (
                  <button key={trm.months} className={months === trm.months ? 'is-active' : ''} aria-pressed={months === trm.months} onClick={() => setMonths(trm.months)}>
                    {trm.months} {t('common.mo')}{trm.discount ? ` · −${trm.discount * 100}%` : ''}
                  </button>
                ))}
              </div>
              <dl className="book__lines">
                <div><dt>{formatPrice(d.price)} ₸ × {monthsLabel(months)}</dt><dd>{formatPrice(q.base)} ₸</dd></div>
                {q.discount > 0 && <div><dt>{t('listing.discount')}</dt><dd className="text-green">−{formatPrice(q.discount)} ₸</dd></div>}
              </dl>
              <div className="book__total"><span>{t('listing.total')}</span><strong>{formatPrice(q.total)} ₸</strong></div>
              {isOwnListing || preview ? (
                <p className="book__safe">
                  <ShieldCheck size={16} />{' '}
                  {preview
                    ? 'Предпросмотр — бронь недоступна'
                    : 'Ваше объявление'}
                </p>
              ) : (
                <>
                  <button className="btn btn--primary btn--block btn--lg" onClick={rent}>{t('listing.rentBtn')}</button>
                  <button className="btn btn--outline btn--block" onClick={messageOwner}><MessageSquare size={18} /> {t('listing.msgOwner')}</button>
                  <div className="shield-banner">
                    <span className="shield-banner__icon"><ShieldCheck size={18} /></span>
                    <div className="shield-banner__body">
                      <strong>Storage Shield · до 500 000 ₸</strong>
                      <p>Эскроу-холд · фото-акт при заезде</p>
                      <div className="shield-banner__links">
                        <button type="button" onClick={() => setOpenRules(true)}>Подробнее</button>
                        <button type="button" onClick={() => setOpenContract(true)}>Образец договора</button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="owner">
              <div className="owner__top">
                <span className="owner__avatar">{d.owner.initials}</span>
                <span>
                  <strong>{d.owner.name}</strong>
                  <span className="owner__badge"><ShieldCheck size={14} /> {t('listing.trustedOwner')}</span>
                </span>
              </div>
              <dl className="owner__stats">
                <div><dt>★ {d.owner.rating.toFixed(1)}</dt><dd>{d.owner.reviews} {plural(d.owner.reviews, REVIEW_FORMS)}</dd></div>
                <div><dt>{d.owner.response}</dt><dd>{t('listing.respTime')}</dd></div>
                <div><dt>{d.owner.months} {t('common.mo')}</dt><dd>{t('listing.onPlatform')}</dd></div>
              </dl>
              <ul className="owner__checks">
                {d.owner.phoneVerified && <li><Check size={15} /> {t('listing.phoneOk')}</li>}
                {d.verified && <li><Check size={15} /> {t('listing.verifiedOwner')}</li>}
                <li><Check size={15} /> {t('listing.docsOk')}</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
      <Storage3DModal open={open3d} onClose={() => setOpen3d(false)} listing={d} title={`3D-вид: ${d.fullTitle}`} />
      <RulesModal open={openRules} onClose={() => setOpenRules(false)} />
      <ContractModal
        open={openContract}
        onClose={() => setOpenContract(false)}
        readOnly
        data={{
          id: d.id,
          listing: { title: d.fullTitle, address: d.fullAddress },
          owner: { name: d.owner?.name },
          tenant: { fio: user?.name || '—', iin: 'указывается при оформлении', phone: user?.phone || '—' },
          start: fmtDate(start),
          end: `${monthsLabel(months)} от даты заезда`,
          months,
          total: q.total,
        }}
      />
    </div>
  )
}
