import { useMemo, useRef, useState } from 'react'
import { Check, Minus, Navigation, Plus, X } from 'lucide-react'
import { formatPrice } from '../app/spaceFit'
import AlmatyLeafletMap from '../components/AlmatyLeafletMap'
import { ALMATY_CENTER, CITY_CENTERS, DISTRICTS, distanceKm } from './geo'
import { cityOf } from './filters'

export default function SearchMap({ listings, selectedId, hoverId, onSelect, onOpen, onMoved, locationLabel }) {
  const [searchOnMove, setSearchOnMove] = useState(true)
  const [me, setMe] = useState(ALMATY_CENTER)
  const mapApiRef = useRef(null)

  const targetView = useMemo(() => {
    const district = DISTRICTS.find((d) => d.label === locationLabel)
    if (district) return { center: { lat: district.lat, lng: district.lng }, zoom: 13 }
    const city = cityOf(locationLabel || 'Алматы')
    if (city && CITY_CENTERS[city]) return { center: CITY_CENTERS[city], zoom: 12 }
    return { center: ALMATY_CENTER, zoom: 12 }
  }, [locationLabel])

  const leafletPins = useMemo(
    () =>
      (listings || [])
        .filter((l) => Number.isFinite(l.lat) && Number.isFinite(l.lng))
        .map((l) => ({
          id: l.id,
          lat: l.lat,
          lng: l.lng,
          price: l.price,
          label: `${formatPrice(l.price)} ₸`,
        })),
    [listings],
  )

  const selected = (listings || []).find((l) => l.id === selectedId)

  const handleViewportChanged = (bbox) => {
    if (searchOnMove && onMoved) onMoved(bbox)
  }

  const recenter = () => {
    if (!navigator.geolocation) {
      mapApiRef.current?.resetView(targetView.center.lat, targetView.center.lng, targetView.zoom)
      if (onMoved) onMoved(null)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        if (distanceKm(pt, ALMATY_CENTER) < 35) {
          setMe(pt)
          mapApiRef.current?.flyTo(pt.lat, pt.lng, 14)
        } else {
          setMe(ALMATY_CENTER)
          mapApiRef.current?.resetView(targetView.center.lat, targetView.center.lng, targetView.zoom)
        }
        if (onMoved) onMoved(null)
      },
      () => {
        mapApiRef.current?.resetView(targetView.center.lat, targetView.center.lng, targetView.zoom)
        if (onMoved) onMoved(null)
      },
      { timeout: 6000 },
    )
  }

  return (
    <div className="smap">
      <div className="smap__viewport">
        <AlmatyLeafletMap
          center={targetView.center}
          zoom={targetView.zoom}
          flyKey={locationLabel || 'Алматы'}
          pins={leafletPins}
          selectedId={selectedId}
          hoverId={hoverId}
          onSelectPin={onSelect}
          me={me}
          onViewportChanged={handleViewportChanged}
          layerToggleBottomLeft={false}
          mapApiRef={mapApiRef}
        />
      </div>

      {selected && (
        <div className="smap__popup">
          {selected.img && <img src={selected.img} alt="" />}
          <div>
            <strong>{selected.title}</strong>
            <small>{formatPrice(selected.price)} ₸ / мес{selected.km !== null ? ` · ${selected.km} км` : ''}</small>
          </div>
          <button className="btn btn--primary btn--xs" onClick={() => onOpen(selected)}>Смотреть</button>
          <button className="smap__popup-close" aria-label="Закрыть превью" onClick={() => onSelect(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      <label className="smap__toggle">
        <input type="checkbox" checked={searchOnMove} onChange={(e) => setSearchOnMove(e.target.checked)} />
        <span className="box">{searchOnMove && <Check size={12} strokeWidth={3} />}</span>
        Искать при перемещении карты
      </label>

      <div className="smap__controls">
        <div className="map__zoom">
          <button type="button" aria-label="Приблизить" onClick={() => mapApiRef.current?.zoomIn()}><Plus size={18} /></button>
          <button type="button" aria-label="Отдалить" onClick={() => mapApiRef.current?.zoomOut()}><Minus size={18} /></button>
        </div>
        <button type="button" className="map__locate" aria-label="Вернуться к моему местоположению" onClick={recenter}><Navigation size={17} /></button>
      </div>

      <span className="smap__legend"><i /> Вы здесь</span>
    </div>
  )
}
