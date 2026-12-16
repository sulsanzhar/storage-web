import { useEffect, useState } from 'react'
import { ArrowRight, Heart, MapPin, Scan, Search, Star, User } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PLACES, TENANT_STEPS } from '../data'
import Icon from '../components/Icon'
import { searchListings } from '../api/catalog'
import { mapCardDtoToListing } from '../search/mappers'
import { formatPrice } from '../app/spaceFit'
import { useI18n } from '../i18n'

export function PlaceCard({ place, liked, onLike }) {
  const { t, tr } = useI18n()
  return (
    <article className="place">
      <div className="place__media">
        <img src={place.img} alt={place.title} loading="lazy" />
        <span className="tag"><Icon name={place.typeIcon} size={13} /> {tr(place.type)}</span>
        <button
          className={`like ${liked ? 'is-liked' : ''}`}
          aria-label={liked ? t('listing.inFav') : t('listing.toFav')}
          aria-pressed={liked}
          onClick={() => onLike(place.id)}
        >
          <Heart size={18} />
        </button>
      </div>
      <div className="place__body">
        <h3><Link to={`/listing/${place.id}`}>{place.title}</Link></h3>
        <p className="place__addr"><MapPin size={15} /> {place.address}</p>
        <div className="place__tags">
          <span className="chip chip--blue"><Scan size={12} /> {place.size}</span>
          <span className="chip"><Icon name={place.typeIcon} size={12} /> {tr(place.type)}</span>
        </div>
        <div className="place__foot">
          <p className="price"><strong>{place.price} ₸</strong> / {t('common.month')}</p>
          <p className="rating"><Star size={15} /> <strong>{place.rating}</strong> · {place.reviews}</p>
        </div>
      </div>
    </article>
  )
}

export function Popular({ liked, onLike }) {
  const { t } = useI18n()
  const [places, setPlaces] = useState(PLACES)

  useEffect(() => {
    const controller = new AbortController()
    searchListings({ sort: 'popular', limit: 6, page: 1 }, { signal: controller.signal })
      .then((res) => {
        if (!res?.items?.length) return
        setPlaces(
          res.items.map((dto) => {
            const m = mapCardDtoToListing(dto)
            return {
              id: m.id,
              title: m.title,
              address: m.address,
              size: `${m.area} м²`,
              type: m.tag,
              typeIcon: m.icon,
              price: formatPrice(m.price),
              rating: (m.rating || 0).toFixed(1),
              reviews: `${m.reviewsCount} отз.`,
              img: m.img,
            }
          }),
        )
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  return (
    <section className="section pattern-bg" id="popular">
      <div className="container">
        <header className="section-head section-head--row">
          <div>
            <h2>{t('popular.title')}</h2>
            <p>{t('popular.sub')}</p>
          </div>
          <Link to="/search" className="btn btn--outline">{t('popular.all')} <ArrowRight size={17} /></Link>
        </header>
        <div className="grid grid--3">
          {places.map((p) => (
            <PlaceCard key={p.id} place={p} liked={liked.includes(p.id)} onLike={onLike} />
          ))}
        </div>
      </div>
    </section>
  )
}

export function HowItWorks() {
  const { t } = useI18n()
  return (
    <section className="section section--how" id="how">
      <div className="container">
        <header className="section-head section-head--center">
          <span className="pill pill--blue"><User size={13} /> {t('how.badge')}</span>
          <h2>{t('how.title')}</h2>
          <p>{t('how.sub')}</p>
        </header>
        <ol className="steps">
          {TENANT_STEPS.map((s, i) => (
            <li key={s.title} className="step">
              <div className="step__num"><span>{i + 1}</span><i /></div>
              <span className="step__label"><Icon name={s.icon} size={16} /> {t('how.step', { n: i + 1 })}</span>
              <h3>{t(`how.${i}.title`)}</h3>
              <p>{t(`how.${i}.text`)}</p>
            </li>
          ))}
        </ol>
        <div className="center">
          <a href="#top" className="btn btn--primary"><Search size={18} /> {t('hero.findBtn')}</a>
        </div>
      </div>
    </section>
  )
}
