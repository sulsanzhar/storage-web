import { Car, Clock, Flame, Heart, MapPin, PhoneCall, Plug, Rotate3d, ShieldCheck, Star, Sun, Video, ArrowUpDown } from 'lucide-react'
import Icon from '../components/Icon'
import { formatPrice } from '../app/spaceFit'
import { useI18n } from '../i18n'

const CHIPS = {
  h24: { label: '24/7', Icon: Clock, tone: 'green' },
  call: { label: 'По звонку', Icon: PhoneCall, tone: 'orange' },
  video: { label: 'Видео', Icon: Video },
  heat: { label: 'Отопление', Icon: Flame },
  security: { label: 'Охрана', Icon: ShieldCheck },
  power: { label: 'Розетка 220V', Icon: Plug },
  lift: { label: 'Лифт', Icon: ArrowUpDown },
  dry: { label: 'Сухо', Icon: Sun },
  car: { label: 'Подъезд для авто', Icon: Car },
}

const CHIP_ORDER = ['h24', 'call', 'video', 'heat', 'security', 'power', 'lift', 'dry', 'car']

function chipsFor(l) {
  if (l.chips) return l.chips
  const has = new Set([...l.amen, ...l.extra, ...(l.access === 'call' ? ['call'] : [])])
  return CHIP_ORDER.filter((k) => has.has(k)).slice(0, 3)
}

function View3d({ l, on3d, small }) {
  const { t } = useI18n()
  if (!on3d) return null
  return (
    <button className={`view3d-btn ${small ? 'view3d-btn--sm' : ''}`} onClick={(e) => { e.stopPropagation(); on3d(l) }} aria-label={`${t('search.3d')}: ${l.title}`}>
      <Rotate3d size={small ? 14 : 16} /> {small ? '3D' : t('search.3d')}
    </button>
  )
}

function PriceBadge({ fair }) {
  const { tr } = useI18n()
  if (!fair || fair.verdict === 'market') return null
  return <span className={`ml-price ml-price--${fair.verdict}`} title={`${formatPrice(fair.predicted)} ₸`}>{tr(fair.label)}</span>
}

function Like({ liked, onLike, id }) {
  const { t } = useI18n()
  return (
    <button
      className={`like ${liked ? 'is-liked' : ''}`}
      aria-label={liked ? t('listing.inFav') : t('listing.toFav')}
      aria-pressed={liked}
      onClick={(e) => { e.stopPropagation(); onLike(id) }}
    >
      <Heart size={18} />
    </button>
  )
}

export function ListingCard({ l, liked, onLike, selected, onSelect, onOpen, on3d, fair }) {
  const { t, tr } = useI18n()
  return (
    <article className={`lcard ${selected ? 'is-selected' : ''}`} onClick={() => onSelect(l.id)}>
      <div className="lcard__media">
        <img src={l.img} alt={l.title} loading="lazy" />
        <span className="tag"><Icon name={l.icon} size={13} /> {tr(l.tag)}</span>
        <Like liked={liked} onLike={onLike} id={l.id} />
        <View3d l={l} on3d={on3d} />
      </div>
      <div className="lcard__body">
        <div className="lcard__top">
          <h3>{l.title}</h3>
          <span className="lcard__rating"><Star size={15} /> {l.rating.toFixed(1)}</span>
        </div>
        <p className="lcard__addr"><MapPin size={15} /> {l.address} <b>· {l.km} {t('common.km')}</b></p>
        <div className="lcard__chips">
          {chipsFor(l).map((k) => {
            const c = CHIPS[k]
            return <span key={k} className={`fchip ${c.tone ? `fchip--${c.tone}` : ''}`}><c.Icon size={13} /> {tr(c.label)}</span>
          })}
        </div>
        <div className="lcard__foot">
          <p className="price"><strong>{formatPrice(l.price)} ₸</strong> / {t('common.mo')} <PriceBadge fair={fair} /></p>
          <button className={`btn btn--sm ${selected ? 'btn--primary' : 'btn--outline'}`} onClick={(e) => { e.stopPropagation(); onOpen(l) }}>
            {t('common.watch')}
          </button>
        </div>
      </div>
    </article>
  )
}

export function ListingRow({ l, liked, onLike, selected, onSelect, onHover, on3d, fair }) {
  const { t, tr } = useI18n()
  return (
    <article
      className={`lrow ${selected ? 'is-selected' : ''}`}
      onClick={() => onSelect(l.id)}
      onMouseEnter={() => onHover(l.id)}
      onMouseLeave={() => onHover(null)}
    >
      <div className="lrow__media">
        <img src={l.img} alt={l.title} loading="lazy" />
        <Like liked={liked} onLike={onLike} id={l.id} />
        <View3d l={l} on3d={on3d} small />
      </div>
      <div className="lrow__body">
        <div className="lrow__top">
          <span className="chip"><Icon name={l.icon} size={13} /> {tr(l.tag)}</span>
          <span className="lcard__rating"><Star size={14} /> {l.rating.toFixed(1)}</span>
        </div>
        <h3>{l.title}</h3>
        <p className="lrow__addr"><MapPin size={13} /> {l.address} · {l.km} {t('common.km')}</p>
        <p className="price"><strong>{formatPrice(l.price)} ₸</strong> / {t('common.mo')} <PriceBadge fair={fair} /></p>
      </div>
    </article>
  )
}

export function SkeletonCard() {
  return (
    <div className="lcard lcard--skeleton" aria-hidden="true">
      <div className="sk sk--media" />
      <div className="lcard__body">
        <div className="sk sk--line" style={{ width: '70%' }} />
        <div className="sk sk--line sk--thin" style={{ width: '50%' }} />
        <div className="sk-row"><span className="sk sk--pill" /><span className="sk sk--pill" /><span className="sk sk--pill sk--wide" /></div>
        <div className="sk-row sk-row--between"><span className="sk sk--price" /><span className="sk sk--btn" /></div>
      </div>
    </div>
  )
}
