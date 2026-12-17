import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import '../leaflet-map.css'
import { ALMATY_CENTER } from '../search/geo'
import { formatPrice } from '../app/spaceFit'

const TILE_LAYERS = {
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    },
  },
  scheme: {
    url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    options: {
      subdomains: 'abc',
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap, HOT',
    },
  },
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export default function AlmatyLeafletMap({
  center = ALMATY_CENTER,
  zoom = 12,
  flyKey,
  pins = [],
  selectedId,
  hoverId,
  onSelectPin,
  me = null,
  radiusKm = null,
  onViewportChanged,
  enableClustering = true,
  showLayerToggle = true,
  layerToggleBottomLeft = true,
  mapApiRef,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const tileLayerRef = useRef(null)
  const markersLayerRef = useRef(null)
  const overlayLayerRef = useRef(null)
  const programmaticUntilRef = useRef(0)
  const debounceTimerRef = useRef(null)
  const lastFlyKeyRef = useRef(flyKey)

  const onViewportRef = useRef(onViewportChanged)
  onViewportRef.current = onViewportChanged
  const onSelectPinRef = useRef(onSelectPin)
  onSelectPinRef.current = onSelectPin

  const [tileMode, setTileMode] = useState('osm')
  const [mapZoom, setMapZoom] = useState(zoom)

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const map = L.map(el, {
      center: [center.lat, center.lng],
      zoom,
      minZoom: 10,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
      dragging: true,
    })
    map.attributionControl.setPrefix(false)

    const initial = TILE_LAYERS.osm
    const tileLayer = L.tileLayer(initial.url, initial.options).addTo(map)
    const overlayLayer = L.layerGroup().addTo(map)
    const markersLayer = L.layerGroup().addTo(map)

    mapRef.current = map
    tileLayerRef.current = tileLayer
    overlayLayerRef.current = overlayLayer
    markersLayerRef.current = markersLayer

    if (mapApiRef) {
      mapApiRef.current = {
        zoomIn: () => map.zoomIn(),
        zoomOut: () => map.zoomOut(),
        flyTo: (lat, lng, z = 13) => {
          programmaticUntilRef.current = Date.now() + 700
          map.flyTo([lat, lng], z, { duration: 0.55 })
        },
        resetView: (lat = center.lat, lng = center.lng, z = zoom) => {
          programmaticUntilRef.current = Date.now() + 700
          map.flyTo([lat, lng], z, { duration: 0.55 })
        },
      }
    }

    const cancelUserDebounce = () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
        debounceTimerRef.current = null
      }
    }

    const markUserGesture = () => {
      programmaticUntilRef.current = 0
      cancelUserDebounce()
    }

    const handleMoveEnd = () => {
      setMapZoom(map.getZoom())
      if (Date.now() < programmaticUntilRef.current) {
        programmaticUntilRef.current = 0
        return
      }
      if (onViewportRef.current) {
        cancelUserDebounce()
        debounceTimerRef.current = setTimeout(() => {
          const b = map.getBounds()
          const bbox = [
            b.getSouth().toFixed(5),
            b.getWest().toFixed(5),
            b.getNorth().toFixed(5),
            b.getEast().toFixed(5),
          ].join(',')
          onViewportRef.current?.(bbox)
        }, 220)
      }
    }

    el.addEventListener('wheel', markUserGesture, { passive: true })
    map.on('dragstart', markUserGesture)
    map.on('movestart zoomstart', cancelUserDebounce)
    map.on('moveend', handleMoveEnd)

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false })
    })
    ro.observe(el)

    return () => {
      cancelUserDebounce()
      el.removeEventListener('wheel', markUserGesture)
      ro.disconnect()
      map.off('dragstart', markUserGesture)
      map.off('movestart zoomstart', cancelUserDebounce)
      map.off('moveend', handleMoveEnd)
      map.remove()
      mapRef.current = null
      tileLayerRef.current = null
      overlayLayerRef.current = null
      markersLayerRef.current = null
      if (mapApiRef) mapApiRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Switch tile layer when user toggles Схема / Улицы
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current)
    }
    const cfg = TILE_LAYERS[tileMode] || TILE_LAYERS.scheme
    tileLayerRef.current = L.tileLayer(cfg.url, cfg.options).addTo(map)
  }, [tileMode])

  // Programmatic flyTo when flyKey changes
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (flyKey === undefined || flyKey === lastFlyKeyRef.current) return
    lastFlyKeyRef.current = flyKey
    programmaticUntilRef.current = Date.now() + 700
    map.flyTo([center.lat, center.lng], zoom, { duration: 0.55 })
  }, [flyKey, center.lat, center.lng, zoom])

  // Render "You are here" marker and optional radius circle
  useEffect(() => {
    const layer = overlayLayerRef.current
    if (!layer) return
    layer.clearLayers()

    if (me && Number.isFinite(me.lat) && Number.isFinite(me.lng)) {
      if (Number.isFinite(radiusKm) && radiusKm > 0) {
        L.circle([me.lat, me.lng], {
          radius: radiusKm * 1000,
          color: '#3b6bf6',
          weight: 1.8,
          dashArray: '6 6',
          fillColor: '#3b6bf6',
          fillOpacity: 0.1,
          interactive: false,
        }).addTo(layer)
      }

      const labelHtml = me.label ? `<em class="ss-map-me-label">${escapeHtml(me.label)}</em>` : ''
      const meIcon = L.divIcon({
        className: 'leaflet-div-icon',
        html: `<div class="ss-map-me-wrap"><span class="ss-map-me"></span>${labelHtml}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      })
      L.marker([me.lat, me.lng], { icon: meIcon, interactive: false, zIndexOffset: 250 }).addTo(layer)
    }
  }, [me, radiusKm])

  // Render pins & smart clusters
  useEffect(() => {
    const map = mapRef.current
    const layer = markersLayerRef.current
    if (!map || !layer) return
    layer.clearLayers()

    const validPins = (pins || []).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
    if (!validPins.length) return

    const shouldCluster = enableClustering && mapZoom <= 13 && validPins.length > 10

    const renderSinglePin = (pin) => {
      const isSelected = pin.id === selectedId
      const isHover = pin.id === hoverId
      const cls = [
        'ss-map-pin',
        isSelected ? 'is-active' : '',
        isHover ? 'is-hover' : '',
        pin.dimmed ? 'is-out' : '',
      ]
        .filter(Boolean)
        .join(' ')
      const icon = L.divIcon({
        className: 'leaflet-div-icon',
        html: `<button type="button" class="${cls}">${escapeHtml(pin.label)}</button>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      })
      const marker = L.marker([pin.lat, pin.lng], {
        icon,
        zIndexOffset: isSelected ? 900 : isHover ? 700 : 300,
      })
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e)
        onSelectPinRef.current?.(pin.id)
      })
      marker.addTo(layer)
    }

    if (!shouldCluster) {
      for (const pin of validPins) {
        renderSinglePin(pin)
      }
      return
    }

    // Keep selected & hovered pins unclustered so they are always visible
    const priorityPins = []
    const regularPins = []
    for (const p of validPins) {
      if (p.id === selectedId || p.id === hoverId) priorityPins.push(p)
      else regularPins.push(p)
    }

    const clusters = []
    const CLUSTER_PX = 52
    for (const p of regularPins) {
      const pt = map.latLngToContainerPoint([p.lat, p.lng])
      let target = null
      for (const c of clusters) {
        if (Math.hypot(c.pt.x - pt.x, c.pt.y - pt.y) < CLUSTER_PX) {
          target = c
          break
        }
      }
      if (target) {
        target.items.push(p)
      } else {
        clusters.push({ pt, items: [p] })
      }
    }

    for (const c of clusters) {
      if (c.items.length === 1) {
        renderSinglePin(c.items[0])
      } else {
        const avgLat = c.items.reduce((s, p) => s + p.lat, 0) / c.items.length
        const avgLng = c.items.reduce((s, p) => s + p.lng, 0) / c.items.length
        const prices = c.items.map((p) => Number(p.price)).filter((n) => Number.isFinite(n) && n > 0)
        const minPrice = prices.length ? Math.min(...prices) : null
        const text = minPrice ? `${c.items.length} · от ${formatPrice(minPrice)} ₸` : `${c.items.length}`
        const icon = L.divIcon({
          className: 'leaflet-div-icon',
          html: `<button type="button" class="ss-map-cluster">${escapeHtml(text)}</button>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        })
        const marker = L.marker([avgLat, avgLng], { icon, zIndexOffset: 450 })
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e)
          map.flyTo([avgLat, avgLng], Math.min(16, map.getZoom() + 2), { duration: 0.45 })
        })
        marker.addTo(layer)
      }
    }

    for (const p of priorityPins) {
      renderSinglePin(p)
    }
  }, [pins, selectedId, hoverId, mapZoom, enableClustering])

  return (
    <div className="almaty-map-root">
      <div ref={containerRef} className="almaty-map-canvas" />
      {showLayerToggle && (
        <div
          className="ss-layer-toggle"
          style={layerToggleBottomLeft ? undefined : { left: 'auto', bottom: 'auto', top: '16px', right: '62px' }}
          role="group"
          aria-label="Стиль карты"
        >
          <button
            type="button"
            className={tileMode === 'scheme' ? 'is-active' : ''}
            onClick={() => setTileMode('scheme')}
          >
            Схема
          </button>
          <button
            type="button"
            className={tileMode === 'osm' ? 'is-active' : ''}
            onClick={() => setTileMode('osm')}
          >
            Улицы
          </button>
        </div>
      )}
    </div>
  )
}
