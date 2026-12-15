import { useEffect, useMemo, useRef, useState } from 'react'
import { Globe, List, Map as MapIcon, Minus, Navigation, Plus, Scan, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CITIES, MAP_COUNTS, MAP_FILTERS, MAP_PINS, PLACES } from '../data'
import Dropdown from '../components/Dropdown'
import { fetchFacets, fetchMapPins } from '../api/catalog'
import { CODE_TO_RU_TYPE, projectLatLng, RU_TYPE_TO_CODE } from '../search/mappers'
import { formatPrice } from '../app/spaceFit'

const ROADS_V = [28.9, 42.1, 58.6, 71.8, 85.9]
const ROADS_H = [14.9, 36.4, 57.3, 74.2]
const PARKS = [
  { x: 26, y: 41, w: 22, h: 30 },
  { x: 42.6, y: 69, w: 10, h: 20 },
  { x: 62, y: 30, w: 7, h: 18 },
  { x: 81, y: 60, w: 14, h: 32 },
]
const DISTRICTS = [
  { name: 'Алатауский', x: 31, y: 7 },
  { name: 'Жетысуский', x: 64, y: 7 },
  { name: 'Турксибский', x: 91, y: 9 },
  { name: 'Медеуский', x: 79, y: 24 },
  { name: 'Ауэзовский', x: 34, y: 48 },
  { name: 'Наурызбайский', x: 30, y: 67 },
  { name: 'Бостандыкский', x: 53, y: 67 },
]

function pluralPlaces(n) {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return 'место'
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'места'
  return 'мест'
}

export default function MapSection() {
  const [city, setCity] = useState('Алматы')
  const [filter, setFilter] = useState('Все')
  const [selected, setSelected] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [livePins, setLivePins] = useState(null)
  const [liveFacets, setLiveFacets] = useState(null)
  const viewportRef = useRef(null)

  useEffect(() => {
    const el = viewportRef.current
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) * 0.55
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const apiCity = city === 'Алматы' ? 'Almaty' : city
    const typeCode = filter !== 'Все' ? RU_TYPE_TO_CODE[filter] : undefined

    Promise.all([
      fetchFacets(apiCity, { signal: controller.signal }),
      fetchMapPins({ city: apiCity, types: typeCode ? [typeCode] : undefined }, { signal: controller.signal }),
    ])
      .then(([facetsRes, pinsRes]) => {
        setLiveFacets(facetsRes)
        const mapped = (pinsRes || []).slice(0, 30).map((pin) => {
          const [x, y] = projectLatLng(pin.lat, pin.lng)
          return {
            id: pin.id,
            x,
            y,
            type: CODE_TO_RU_TYPE[pin.type] || pin.type,
            price: formatPrice(pin.price),
            title: pin.title || `${CODE_TO_RU_TYPE[pin.type] || pin.type}`,
            size: pin.area ? `${pin.area} м²` : '',
            img: pin.coverUrl || '/demo/place-1.jpg',
          }
        })
        setLivePins(mapped)
        if (mapped.length) setSelected(mapped[0].id)
      })
      .catch(() => {})

    return () => controller.abort()
  }, [city, filter])

  const pins = useMemo(() => {
    if (livePins) return livePins
    return MAP_PINS.filter((p) => filter === 'Все' || p.type === filter)
  }, [livePins, filter])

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
      const code = RU_TYPE_TO_CODE[filter]
      return code ? (liveFacets.byType?.[code] ?? 0) : 0
    }
    return city === 'Алматы' ? MAP_COUNTS[filter] : 0
  }, [liveFacets, city, filter])

  return (
    <section className="section pattern-bg" id="map">
      <div className="container">
        <header className="section-head section-head--row">
          <div>
            <h2>Места хранения рядом с вами</h2>
            <p>Интерактивная карта: доступные объявления, цены и районы. Начинаем с Алматы — следом другие города Казахстана.</p>
          </div>
          <Link to="/search?view=map" className="btn btn--primary"><MapIcon size={17} /> Открыть поиск на карте</Link>
        </header>

        <div className="map">
          <div className="map__viewport" ref={viewportRef}>
            <div className="map__layer" style={{ transform: `scale(${zoom})` }}>
              {PARKS.map((p, i) => (
                <span key={i} className="map__park" style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, height: `${p.h}%` }} />
              ))}
              <svg className="map__rivers" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <polygon points="44,0 47.5,0 39.5,100 36,100" />
                <polygon points="67,0 69.5,0 75,100 72.5,100" />
              </svg>
              {ROADS_V.map((x) => <span key={x} className="map__road map__road--v" style={{ left: `${x}%` }} />)}
              {ROADS_H.map((y) => <span key={y} className="map__road map__road--h" style={{ top: `${y}%` }} />)}
              <svg className="map__mountains" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
                <polygon points="0,30 0,17 8,6 17,20 26,1 35,18 45,2 54,17 63,1 72,16 82,1 92,14 100,8 100,30" />
                <polygon className="snow" points="26,1 28.2,4.8 26.8,4.2 25,5" />
                <polygon className="snow" points="45,2 47.4,5.6 45.6,5.2 43.6,5.8" />
                <polygon className="snow" points="82,1 84.4,4.8 82.6,4.4 80.8,5" />
              </svg>
              {DISTRICTS.map((d) => (
                <span key={d.name} className="map__district" style={{ left: `${d.x}%`, top: `${d.y}%` }}>{d.name}</span>
              ))}
              <span className="map__me" style={{ left: '56.5%', top: '52.8%' }} aria-label="Вы здесь" />
              {pins.map((p) => (
                <button
                  key={p.id}
                  className={`map__pin ${p.id === selected ? 'is-active' : ''}`}
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                  onClick={() => setSelected(p.id)}
                  aria-label={`${p.type}, ${p.price} тенге в месяц`}
                >
                  {p.price} ₸
                </button>
              ))}
              {active && place && (
                <div className="map__popup" style={{ left: `${active.x}%`, top: `${active.y}%` }}>
                  <img src={place.img} alt="" />
                  <div>
                    <strong>{place.title}</strong>
                    <p className="price"><b>{active.price} ₸</b> / месяц</p>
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
            </div>
          </div>

          <aside className="map__panel">
            <Dropdown icon={<Globe size={17} />} label="Город" value={city} options={CITIES} onChange={setCity} className="field--compact" />
            <h3>{count} {pluralPlaces(count)} на карте</h3>
            <p className="map__soon">{city === 'Алматы' ? 'Скоро: Астана, Шымкент и другие города' : `${city} — скоро на карте`}</p>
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
              <button aria-label="Приблизить" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.2).toFixed(1)))}><Plus size={18} /></button>
              <button aria-label="Отдалить" onClick={() => setZoom((z) => Math.max(1, +(z - 0.2).toFixed(1)))}><Minus size={18} /></button>
            </div>
            <button className="map__locate" aria-label="Моё местоположение" onClick={() => { setZoom(1); setFilter('Все') }}>
              <Navigation size={17} />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
