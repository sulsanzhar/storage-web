import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Box, Calendar, Check, ChevronLeft, ChevronRight, LayoutGrid, Loader2, Map as MapIcon, MapPin, RotateCcw,
  Scan, Search, SlidersHorizontal, Sparkles, Wallet,
} from 'lucide-react'
import Dropdown from '../components/Dropdown'
import { CornerOrnament } from '../components/Ornament'
import { fetchMapPins, searchListings } from '../api/catalog'
import { AREA_OPTIONS, LOCATIONS, PRICE_OPTIONS, TERM_OPTIONS, TYPE_OPTIONS } from './listings'
import {
  cityIn, cityOf, countAdvanced, countQuick, EMPTY_FILTERS, emptyReason, filtersFromParams, filtersToParams, placesWord,
} from './filters'
import {
  filtersToApiParams, mapCardDtoToListing, mapSuggestionDto, projectLatLng,
} from './mappers'
import FilterChip from './FilterChip'
import FiltersModal from './FiltersModal'
import SearchMap from './SearchMap'
import { ListingCard, ListingRow, SkeletonCard } from './ListingCard'
import Storage3DModal from '../three/Storage3DModal'
import { useI18n } from '../i18n'

const GRID_PAGE = 12
const MAP_PAGE = 4
const RELAX_ICONS = { wallet: Wallet, scan: Scan, grid: LayoutGrid, calendar: Calendar, sliders: SlidersHorizontal }

function pageList(current, total) {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)
  if (current <= 3) return [1, 2, 3, '…', total]
  if (current >= total - 2) return [1, '…', total - 2, total - 1, total]
  return [1, '…', current, '…', total]
}

export default function SearchPage({ liked, onLike }) {
  const { t, tr } = useI18n()
  const [params, setParams] = useSearchParams()
  const [filters, setFilters] = useState(() => filtersFromParams(params))
  const [view, setView] = useState(params.get('view') === 'map' ? 'map' : 'grid')
  const [near, setNear] = useState(params.get('near') !== '0')
  const [draftQ, setDraftQ] = useState(filters.q)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [modal, setModal] = useState(false)
  const [selectedId, setSelectedId] = useState(undefined)
  const [hoverId, setHoverId] = useState(null)
  const [page, setPage] = useState(1)
  const [gridPage, setGridPage] = useState(1)
  const [view3d, setView3d] = useState(null)
  const [forYou, setForYou] = useState(false)
  const [bbox, setBbox] = useState(null)

  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [need, setNeed] = useState(null)
  const [suggestions, setSuggestions] = useState([])
  const [mapPins, setMapPins] = useState([])
  const abortRef = useRef(null)

  const sortMode = forYou ? 'for_you' : near ? 'distance' : 'rating'

  useEffect(() => {
    setParams(filtersToParams(filters, view, near), { replace: true })
  }, [filters, view, near, setParams])

  // Primary catalog search effect
  useEffect(() => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    const currentPage = view === 'map' ? page : 1
    const limit = view === 'map' ? MAP_PAGE : GRID_PAGE
    const apiParams = filtersToApiParams(filters, {
      sort: sortMode,
      page: currentPage,
      limit,
      bbox: view === 'map' ? bbox : undefined,
    })

    setLoading(true)
    const requests = [searchListings(apiParams, { signal: controller.signal })]
    if (view === 'map') {
      requests.push(fetchMapPins(apiParams, { signal: controller.signal }))
    }

    Promise.all(requests)
      .then(([searchRes, pinsRes]) => {
        const mapped = (searchRes.items || []).map(mapCardDtoToListing)
        setItems(mapped)
        setTotal(searchRes.meta?.total ?? mapped.length)
        setNeed(searchRes.need || null)
        setSuggestions((searchRes.suggestions || []).map(mapSuggestionDto))
        setGridPage(1)

        if (pinsRes) {
          const itemById = new Map(mapped.map((m) => [m.id, m]))
          setMapPins(
            pinsRes.map((pin) => {
              const full = itemById.get(pin.id)
              if (full) return full
              return {
                id: pin.id,
                title: pin.title || `${pin.price} ₸`,
                price: pin.price,
                lat: pin.lat,
                lng: pin.lng,
                map: projectLatLng(pin.lat, pin.lng),
                km: null,
                img: pin.coverUrl || null,
              }
            }),
          )
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setItems([])
          setTotal(0)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [filters, view, sortMode, page, bbox])

  const loadMoreGrid = async () => {
    const nextPage = gridPage + 1
    setLoadingMore(true)
    try {
      const apiParams = filtersToApiParams(filters, {
        sort: sortMode,
        page: nextPage,
        limit: GRID_PAGE,
      })
      const res = await searchListings(apiParams)
      const mapped = (res.items || []).map(mapCardDtoToListing)
      setItems((prev) => {
        const existing = new Set(prev.map((p) => p.id))
        return [...prev, ...mapped.filter((m) => !existing.has(m.id))]
      })
      setGridPage(nextPage)
    } catch {
    } finally {
      setLoadingMore(false)
    }
  }

  const update = (patch) => {
    setFilters((f) => ({ ...f, ...patch }))
    setPage(1)
    setGridPage(1)
    setBbox(null)
  }

  useEffect(() => {
    if (!items.length) return
    setSelectedId((prev) => {
      if (prev === null) return null
      if (prev && (items.some((l) => l.id === prev) || mapPins.some((p) => p.id === prev))) return prev
      return items[0].id
    })
  }, [items, mapPins])

  const handleMapMoved = useCallback((nextBbox) => {
    setBbox(nextBbox)
    setPage(1)
  }, [])

  const submit = (e) => {
    e.preventDefault()
    update({ q: draftQ.trim() })
  }

  const resetAll = (resetLocation = false) => {
    setDraftQ('')
    const shouldResetLoc = resetLocation || cityOf(filters.loc) !== 'Алматы'
    update(shouldResetLoc ? { ...EMPTY_FILTERS } : { ...EMPTY_FILTERS, loc: filters.loc })
  }

  const navigate = useNavigate()
  const openListing = (l) => navigate(`/listing/${l.id}`)

  const typeValue = filters.types.length ? filters.types.map((x) => tr(x)).join(', ') : tr('Любой')
  const areaOpt = AREA_OPTIONS.find((o) => o.id === filters.area)
  const termOpt = TERM_OPTIONS.find((o) => o.id === filters.term)
  const priceOpt = PRICE_OPTIONS.find((o) => o.id === filters.price)
  const badge = countQuick(filters) + countAdvanced(filters)
  const anyFilter = badge > 0 || filters.q || Boolean(bbox) || cityOf(filters.loc) !== 'Алматы'

  const totalPages = Math.max(1, Math.ceil(total / MAP_PAGE))
  const combinedMapItems = useMemo(() => {
    if (!mapPins.length) return items
    return mapPins
  }, [mapPins, items])

  return (
    <div className="search-page pattern-bg">
      <CornerOrnament className="page-corner page-corner--left" />
      <CornerOrnament className="page-corner page-corner--right" />

      <div className="container search-page__inner">
        <div className="sbar-row">
          <form className="sbar" onSubmit={submit}>
            <Dropdown
              icon={<MapPin size={20} />}
              label={t('search.where')}
              value={filters.loc}
              options={LOCATIONS}
              onChange={(loc) => update({ loc })}
              inline={false}
              className="sbar__where"
            />
            <label className="sbar__what">
              <Box size={20} className="text-blue" />
              <span>
                <small>{t('search.what')}</small>
                <input value={draftQ} onChange={(e) => setDraftQ(e.target.value)} placeholder={t('search.whatPh')} />
              </span>
            </label>
            <button type="submit" className="btn btn--primary sbar__go"><Search size={18} /> {t('search.go')}</button>
          </form>
          <button className="btn btn--outline sbar__filters" onClick={() => setModal(true)}>
            <SlidersHorizontal size={18} /> {t('search.filters')} {badge > 0 && <span className="count-badge">{badge}</span>}
          </button>
        </div>

        <div className="qf-row">
          <FilterChip
            multi
            label={t('apphero.type')}
            value={typeValue}
            active={filters.types.length > 0}
            options={TYPE_OPTIONS.map((tp) => ({ id: tp, label: tr(tp) }))}
            selected={filters.types}
            onChange={(types) => update({ types })}
          />
          <FilterChip label={t('apphero.area')} value={tr(areaOpt.label)} active={filters.area !== 'any'} options={AREA_OPTIONS.map((o) => ({ ...o, label: tr(o.label) }))} selected={filters.area} onChange={(area) => update({ area })} />
          <FilterChip label={t('apphero.term')} value={tr(termOpt.label)} active={filters.term !== 'any'} options={TERM_OPTIONS.map((o) => ({ ...o, label: tr(o.label) }))} selected={filters.term} onChange={(term) => update({ term })} />
          <FilterChip label={t('search.price', undefined) === 'search.price' ? (tr('Цена') === 'Цена' ? 'Цена' : t('filters.apply') === 'Apply' ? 'Price' : 'Баға') : 'Цена'} value={tr(priceOpt.label)} active={filters.price !== 'any'} options={PRICE_OPTIONS.map((o) => ({ ...o, label: tr(o.label) }))} selected={filters.price} onChange={(price) => update({ price })} />
          {anyFilter && <button className="link-btn" onClick={() => resetAll(false)}>{t('common.resetAll')}</button>}
        </div>

        {need && (
          <p className="need-hint">
            <Sparkles size={15} /> {t('search.needHint', { q: filters.q, low: need.low, high: need.high })}
            <button onClick={() => { setDraftQ(''); update({ q: '' }) }}>{t('search.remove')}</button>
          </p>
        )}

        <div className="results-head">
          <h1 aria-live="polite">
            {loading ? <><Loader2 size={22} className="spin text-blue" /> {t('search.searching')}</> : t('search.foundCount', { n: total, city: tr(cityOf(filters.loc)) })}
          </h1>
          <div className="results-tools">
            <label className="near">
              <input type="checkbox" checked={near} onChange={(e) => { setNear(e.target.checked); setForYou(false); setPage(1) }} />
              <span className="box">{near && !forYou && <Check size={12} strokeWidth={3} />}</span>
              {t('search.nearFirst')}
            </label>
            {liked.length > 0 && (
              <label className="near near--ml" title="ML">
                <input type="checkbox" checked={forYou} onChange={(e) => { setForYou(e.target.checked); setPage(1) }} />
                <span className="box">{forYou && <Check size={12} strokeWidth={3} />}</span>
                <Sparkles size={14} /> {t('search.forYou')}
              </label>
            )}
            <div className="seg" role="tablist" aria-label="View">
              <button role="tab" aria-selected={view === 'grid'} className={view === 'grid' ? 'is-active' : ''} onClick={() => { setView('grid'); setBbox(null) }}>
                <LayoutGrid size={16} /> {t('search.list')}
              </button>
              <button role="tab" aria-selected={view === 'map'} className={view === 'map' ? 'is-active' : ''} onClick={() => { setView('map'); setPage(1) }}>
                <MapIcon size={16} /> {t('search.map')}
              </button>
            </div>
          </div>
        </div>

        {view === 'map' ? (
          <div className="split">
            <div className="split__list" style={loading && items.length > 0 ? { opacity: 0.58, transition: 'opacity 0.15s' } : undefined}>
              {loading && items.length === 0 ? (
                Array.from({ length: 4 }, (_, i) => <SkeletonCard key={i} />)
              ) : total === 0 ? (
                <div className="empty" style={{ padding: '48px 20px' }}>
                  <span className="empty__icon"><Search size={26} /></span>
                  <h2>{t('search.emptyTitle')}</h2>
                  <p>{bbox ? 'В выбранной области карты нет подходящих мест. Отдалите карту или сбросьте область.' : emptyReason(filters)}</p>
                  <div className="empty__actions">
                    {bbox && (
                      <button className="btn btn--primary btn--sm" onClick={() => { setBbox(null); setPage(1) }}>
                        <RotateCcw size={16} /> Сбросить область карты
                      </button>
                    )}
                    <button className="btn btn--outline btn--sm" onClick={() => resetAll(true)}>
                      <RotateCcw size={16} /> {t('search.resetFilters')}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {items.map((l) => (
                    <ListingRow key={l.id} l={l} liked={liked.includes(l.id)} onLike={onLike} selected={l.id === selectedId} onSelect={setSelectedId} onHover={setHoverId} on3d={setView3d} fair={l.fair} />
                  ))}
                  <div className="pager">
                    <span>{t('search.shown', { from: (page - 1) * MAP_PAGE + 1, to: Math.min(page * MAP_PAGE, total), total })}</span>
                    <nav aria-label="Страницы">
                      <button aria-label="Предыдущая страница" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /></button>
                      {pageList(page, totalPages).map((n, i) =>
                        n === '…' ? <span key={`e${i}`} className="pager__gap">…</span> : (
                          <button key={n} className={n === page ? 'is-active' : ''} aria-current={n === page ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button>
                        ),
                      )}
                      <button aria-label="Следующая страница" disabled={page === totalPages} onClick={() => setPage(page + 1)}><ChevronRight size={16} /></button>
                    </nav>
                  </div>
                </>
              )}
            </div>
            <SearchMap
              listings={combinedMapItems}
              selectedId={selectedId}
              hoverId={hoverId}
              onSelect={setSelectedId}
              onOpen={openListing}
              onMoved={handleMapMoved}
              locationLabel={filters.loc}
            />
          </div>
        ) : loading ? (
          <div className="lgrid">
            {Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : total === 0 ? (
          <div className="empty">
            <span className="empty__icon"><Search size={30} /></span>
            <h2>{t('search.emptyTitle')}</h2>
            <p>{emptyReason(filters)}</p>
            <div className="empty__actions">
              <button className="btn btn--primary" onClick={() => resetAll(true)}><RotateCcw size={18} /> {t('search.resetFilters')}</button>
              <button className="btn btn--outline" onClick={() => { setView('map'); resetAll(true) }}><MapIcon size={18} /> {t('search.showMap')}</button>
            </div>
            {suggestions.length > 0 && <div className="empty__try">
              <span>{t('search.try')}</span>
              {suggestions.map((r) => {
                const RIcon = RELAX_ICONS[r.icon] || SlidersHorizontal
                return <button key={r.label} onClick={() => update(r.patch)}><RIcon size={15} /> {r.label}</button>
              })}
            </div>}
          </div>
        ) : (
          <>
            <div className="lgrid">
              {items.map((l) => (
                <ListingCard key={l.id} l={l} liked={liked.includes(l.id)} onLike={onLike} selected={l.id === selectedId} onSelect={setSelectedId} onOpen={openListing} on3d={setView3d} fair={l.fair} />
              ))}
            </div>
            {items.length < total && (
              <div className="center more">
                <button className="btn btn--outline" disabled={loadingMore} onClick={loadMoreGrid}>
                  {loadingMore ? t('search.loadingMore') : t('search.loadMore', { next: Math.min(GRID_PAGE, total - items.length), rest: total - items.length })}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <Storage3DModal
        open={!!view3d}
        listing={view3d}
        initialText={filters.q}
        onClose={() => setView3d(null)}
        subtitle={filters.q ? `Вещи из поиска: «${filters.q}». Проверьте результат расстановки или добавьте вещи из каталога.` : undefined}
      />

      <FiltersModal
        open={modal}
        filters={filters}
        bbox={view === 'map' ? bbox : undefined}
        onClose={() => setModal(false)}
        onApply={(f) => { setModal(false); update(f) }}
      />
    </div>
  )
}
