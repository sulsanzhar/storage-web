import { useEffect, useMemo, useRef, useState } from 'react'
import { Globe, List, Map as MapIcon, Minus, Navigation, Plus, Scan, Star, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CITIES, MAP_COUNTS, MAP_FILTERS, MAP_PINS, PLACES } from '../data'
import Dropdown from '../components/Dropdown'
import AlmatyLeafletMap from '../components/AlmatyLeafletMap'
import { fetchFacets, fetchMapPins } from '../api/catalog'
import { CODE_TO_RU_TYPE, RU_TYPE_TO_CODE, unprojectXY } from '../search/mappers'
import { ALMATY_CENTER, CITY_CENTERS, distanceKm } from '../search/geo'
import { formatPrice } from '../app/spaceFit'
import { useI18n } from '../i18n'

function pluralPlaces(n) {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return 'место'
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'места'
  return 'мест'
}

export default function MapSection() {
  const { t } = useI18n()
  const [city, setCity] = useState('Алматы')
  const [filter, setFilter] = useState('Все')
  const [selected, setSelected] = useState(1)
  const [livePins, setLivePins] = useState(null)
  const [liveFacets, setLiveFacets] = useState(null)
  const [me, setMe] = useState(ALMATY_CENTER)
  const mapApiRef = useRef(null)

  const cityCenter = CITY_CENTERS[city] || ALMATY_CENTER

  useEffect(() => {
    const controller = new AbortController()
    const apiCity = city === 'Алматы' ? 'Almaty' : city
    const typeCode = filter !== 'Все' ? (RU_TYPE_TO_CODE[filter] || (filter === 'Склад' ? 'BOX' : undefined)) : undefined

    Promise.all([
      fetchFacets(apiCity, { signal: controller.signal }),
      fetchMapPins({ city: apiCity, types: typeCode ? [typeCode] : undefined }, { signal: controller.signal }),
    ])
      .then(([facetsRes, pinsRes]) => {
        setLiveFacets(facetsRes)
        const mapped = (pinsRes || []).slice(0, 120).map((pin) => ({
          id: pin.id,
          lat: pin.lat,
          lng: pin.lng,
          rawPrice: pin.price,
          type: CODE_TO_RU_TYPE[pin.type] || pin.type,
          price: formatPrice(pin.price),
          title: pin.title || `${CODE_TO_RU_TYPE[pin.type] || pin.type}`,
          size: pin.area ? `${pin.area} м²` : '',
          img: pin.coverUrl || '/demo/place-1.jpg',
        }))
        setLivePins(mapped)
        if (mapped.length) setSelected(mapped[0].id)
        else setSelected(null)
      })
      .catch(() => {})

    return () => controller.abort()
  }, [city, filter])

  const pins = useMemo(() => {
    if (livePins) return livePins
    return MAP_PINS.filter((p) => filter === 'Все' || p.type === filter).map((p) => {
      const { lat, lng } = unprojectXY(p.x, p.y)
      return {
        ...p,
        lat,
        lng,
        rawPrice: Number(String(p.price).replace(/\s+/g, '')) || 0,
      }
    })
  }, [livePins, filter])

  const leafletPins = useMemo(
    () =>
      pins.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        price: p.rawPrice,
        label: `${p.price} ₸`,
      })),
    [pins],
  )

  const active = pins.find((p) => p.id === selected)
  const place = active
    ? livePins
      ? {
          id: active.id,
          title: active.title,
          size: active.size,
          img: active.img,
          isLive: true,
        }
      : PLACES.find((p) => p.id === active.placeId)
    : null

  const count = useMemo(() => {
    if (liveFacets) {
      if (filter === 'Все') return liveFacets.total ?? 0
      const code = RU_TYPE_TO_CODE[filter] || (filter === 'Склад' ? 'BOX' : undefined)
      return code ? (liveFacets.byType?.[code] ?? 0) : 0
    }
    return city === 'Алматы' ? MAP_COUNTS[filter] : 0
  }, [liveFacets, city, filter])

  const locateMe = () => {
    if (!navigator.geolocation) {
      mapApiRef.current?.flyTo(cityCenter.lat, cityCenter.lng, 12)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        if (distanceKm(pt, cityCenter) < 40) {
          setMe(pt)
          mapApiRef.current?.flyTo(pt.lat, pt.lng, 14)
        } else {
          setMe(cityCenter)
          mapApiRef.current?.flyTo(cityCenter.lat, cityCenter.lng, 12)
        }
      },
      () => {
        mapApiRef.current?.flyTo(cityCenter.lat, cityCenter.lng, 12)
      },
      { timeout: 6000 },
    )
  }

  return (
    <section className="section pattern-bg" id="map">
      <div className="container">
        <header className="section-head section-head--row">
          <div>
            <h2>{t('map.title')}</h2>
            <p>{t('map.sub')}</p>
          </div>
          <Link to="/search?view=map" className="btn btn--primary"><MapIcon size={17} /> {t('map.openSearch')}</Link>
        </header>

        <div className="map">
          <div className="map__viewport">
            <AlmatyLeafletMap
              center={cityCenter}
              zoom={12}
              flyKey={city}
              pins={leafletPins}
              selectedId={selected}
              onSelectPin={setSelected}
              me={city === 'Алматы' ? me : cityCenter}
              layerToggleBottomLeft={false}
              mapApiRef={mapApiRef}
            />
          </div>

          {active && place && (
            <div className="map__popup map__popup--corner">
              <button type="button" className="map__popup-close" aria-label="Закрыть" onClick={() => setSelected(null)}>
                <X size={13} />
              </button>
              <img src={place.img} alt="" />
              <div>
                <strong>{place.title}</strong>
                <p className="price"><b>{active.price} ₸</b> / {t('common.month')}</p>
                <p className="map__popup-meta">
                  {place.size && <span className="chip chip--blue"><Scan size={11} /> {place.size}</span>}
                  {place.isLive ? (
                    <Link to={`/listing/${place.id}`} className="btn btn--primary btn--xs">Смотреть</Link>
                  ) : (
                    <span className="rating"><Star size={13} /> <b>{place.rating}</b> · {place.reviews}</span>
                  )}
                </p>
              </div>
            </div>
          )}

          <aside className="map__panel">
            <Dropdown icon={<Globe size={17} />} label="Город" value={city} options={CITIES} onChange={setCity} className="field--compact" />
            <h3>{count} {pluralPlaces(count)} на карте</h3>
            <p className="map__soon">{city === 'Алматы' ? 'Интерактивная карта Алматы · крутите колесо или жмите + / −' : `${city} — скоро появятся объявления`}</p>
            <div className="map__filters">
              {MAP_FILTERS.map((f) => (
                <button key={f} className={f === filter ? 'is-active' : ''} aria-pressed={f === filter} onClick={() => setFilter(f)}>{f}</button>
              ))}
            </div>
            <ul className="map__legend">
              <li><span className="lg lg--sel" /> Выбранное помещение</li>
              <li><span className="lg lg--free" /> Свободное помещение</li>
              <li><span className="lg lg--me" /> Вы здесь</li>
            </ul>
            <Link to="/search" className="btn btn--outline btn--block btn--sm"><List size={17} /> Показать списком</Link>
          </aside>

          <div className="map__controls">
            <div className="map__zoom">
              <button type="button" aria-label="Приблизить" onClick={() => mapApiRef.current?.zoomIn()}><Plus size={18} /></button>
              <button type="button" aria-label="Отдалить" onClick={() => mapApiRef.current?.zoomOut()}><Minus size={18} /></button>
            </div>
            <button type="button" className="map__locate" aria-label="Моё местоположение" onClick={locateMe}>
              <Navigation size={17} />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
