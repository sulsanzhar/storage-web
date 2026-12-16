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
  const [params, setParams] = useSearchParams()
  const [filters, setFilters] = useState(() => filtersFromParams(params))
  const [view, setView] = useState(params.get('view') === 'map' ? 'map' : 'grid')
  const [near, setNear] = useState(params.get('near') !== '0')
  const [draftQ, setDraftQ] = useState(filters.q)
  const [completed, setCompleted] = useState(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [modal, setModal] = useState(false)
  const [preferredId, setSelectedId] = useState(undefined)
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
  const moreAbortRef = useRef(null)
  const [searchError, setSearchError] = useState('')

  const sortMode = forYou ? 'for_you' : near ? 'distance' : 'rating'

  useEffect(() => {
    setParams(filtersToParams(filters, view, near), { replace: true })
  }, [filters, view, near, setParams])

  const query = useMemo(() => ({ filters, view, sortMode, page, bbox }), [filters, view, sortMode, page, bbox])
  const loading = completed !== query

  // Primary catalog search effect
  useEffect(() => {
    abortRef.current?.abort()
    moreAbortRef.current?.abort()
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

    const requests = [searchListings(apiParams, { signal: controller.signal })]
    if (view === 'map') {
      requests.push(fetchMapPins(apiParams, { signal: controller.signal }))
    }

    Promise.all(requests)
      .then(([searchRes, pinsRes]) => {
        if (controller.signal.aborted) return
        setSearchError('')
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
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setSearchError('Не удалось загрузить объявления. Повторите поиск.')
          setItems([])
          setTotal(0)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) { setLoadingMore(false); setCompleted(query) }
      })

    return () => { controller.abort(); moreAbortRef.current?.abort() }
  }, [filters, view, sortMode, page, bbox, query])

  const loadMoreGrid = async () => {
    if (loadingMore || loading) return
    const controller = new AbortController()
    moreAbortRef.current?.abort()
    moreAbortRef.current = controller
    const nextPage = gridPage + 1
    setSearchError('')
    setLoadingMore(true)
    try {
      const apiParams = filtersToApiParams(filters, {
        sort: sortMode,
        page: nextPage,
        limit: GRID_PAGE,
      })
      const res = await searchListings(apiParams, { signal: controller.signal })
      if (controller.signal.aborted) return
      const mapped = (res.items || []).map(mapCardDtoToListing)
      setItems((prev) => {
        const existing = new Set(prev.map((p) => p.id))
        return [...prev, ...mapped.filter((m) => !existing.has(m.id))]
      })
      setGridPage(nextPage)
    } catch (err) {
      if (err.name !== 'AbortError') setSearchError('Не удалось загрузить следующую страницу')
    } finally {
      if (!controller.signal.aborted) setLoadingMore(false)
    }
  }

  const update = (patch) => {
    setFilters((f) => ({ ...f, ...patch }))
    setPage(1)
    setGridPage(1)
    setBbox(null)
  }

  const selectedId = preferredId === null || items.some(item => item.id === preferredId) || mapPins.some(pin => pin.id === preferredId)
    ? preferredId : items[0]?.id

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

  const typeValue = filters.types.length ? filters.types.join(', ') : 'Любой'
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
              label="Где ищем"
              value={filters.loc}
              options={LOCATIONS}
              onChange={(loc) => update({ loc })}
              inline={false}
              className="sbar__where"
            />
            <label className="sbar__what">
              <Box size={20} className="text-blue" />
              <span>
                <small>Что храним (необязательно)</small>
                <input value={draftQ} onChange={(e) => setDraftQ(e.target.value)} placeholder="Например: шины, мебель, коробки" />
              </span>
            </label>
            <button type="submit" className="btn btn--primary sbar__go"><Search size={18} /> Найти</button>
          </form>
          <button className="btn btn--outline sbar__filters" onClick={() => setModal(true)}>
            <SlidersHorizontal size={18} /> Фильтры {badge > 0 && <span className="count-badge">{badge}</span>}
          </button>
        </div>

        <div className="qf-row">
          <FilterChip
            multi
            label="Тип помещения"
            value={typeValue}
            active={filters.types.length > 0}
            options={TYPE_OPTIONS.map((t) => ({ id: t, label: t }))}
            selected={filters.types}
            onChange={(types) => update({ types })}
          />
          <FilterChip label="Площадь" value={areaOpt.label} active={filters.area !== 'any'} options={AREA_OPTIONS} selected={filters.area} onChange={(area) => update({ area })} />
          <FilterChip label="Срок аренды" value={termOpt.label} active={filters.term !== 'any'} options={TERM_OPTIONS} selected={filters.term} onChange={(term) => update({ term })} />
          <FilterChip label="Цена" value={priceOpt.label} active={filters.price !== 'any'} options={PRICE_OPTIONS} selected={filters.price} onChange={(price) => update({ price })} />
          {anyFilter && <button className="link-btn" onClick={() => resetAll(false)}>Сбросить всё</button>}
        </div>

        {need && (
          <p className="need-hint">
            <Sparkles size={15} /> Для «{filters.q}» нужно около {need.low}–{need.high} м² — показываем помещения от {need.low} м²
            <button onClick={() => { setDraftQ(''); update({ q: '' }) }}>Убрать</button>
          </p>
        )}

        <div className="results-head">
          <h1 aria-live="polite">
            {!loading && searchError && <span role="alert">{searchError}</span>}
            {loading ? <><Loader2 size={22} className="spin text-blue" /> Ищем места…</> : `${total} ${placesWord(total)} в ${cityIn(filters.loc)}`}
          </h1>
          <div className="results-tools">
            <label className="near">
              <input type="checkbox" checked={near} onChange={(e) => { setNear(e.target.checked); setForYou(false); setPage(1) }} />
              <span className="box">{near && !forYou && <Check size={12} strokeWidth={3} />}</span>
              Сначала ближе
            </label>
            {liked.length > 0 && (
              <label className="near near--ml" title="ML-рекомендации по вашему избранному">
                <input type="checkbox" checked={forYou} onChange={(e) => { setForYou(e.target.checked); setPage(1) }} />
                <span className="box">{forYou && <Check size={12} strokeWidth={3} />}</span>
                <Sparkles size={14} /> Для вас
              </label>
            )}
            <div className="seg" role="tablist" aria-label="Вид">
              <button role="tab" aria-selected={view === 'grid'} className={view === 'grid' ? 'is-active' : ''} onClick={() => { setView('grid'); setBbox(null) }}>
                <LayoutGrid size={16} /> Список
              </button>
              <button role="tab" aria-selected={view === 'map'} className={view === 'map' ? 'is-active' : ''} onClick={() => { setView('map'); setPage(1) }}>
                <MapIcon size={16} /> Карта
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="lgrid">
            {Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : total === 0 ? (
          <div className="empty">
            <span className="empty__icon"><Search size={30} /></span>
            <h2>По вашим фильтрам ничего не найдено</h2>
            <p>{emptyReason(filters)}</p>
            <div className="empty__actions">
              <button className="btn btn--primary" onClick={() => resetAll(true)}><RotateCcw size={18} /> Сбросить фильтры</button>
              {view === 'grid' ? (
                <button className="btn btn--outline" onClick={() => { setView('map'); resetAll(true) }}><MapIcon size={18} /> Показать на карте</button>
              ) : (
                <button className="btn btn--outline" onClick={() => { setView('grid'); resetAll(true) }}><LayoutGrid size={18} /> Показать списком</button>
              )}
            </div>
            {suggestions.length > 0 && <div className="empty__try">
              <span>Попробуйте:</span>
              {suggestions.map((r) => {
                const RIcon = RELAX_ICONS[r.icon] || SlidersHorizontal
                return <button key={r.label} onClick={() => update(r.patch)}><RIcon size={15} /> {r.label}</button>
              })}
            </div>}
          </div>
        ) : view === 'grid' ? (
          <>
            <div className="lgrid">
              {items.map((l) => (
                <ListingCard key={l.id} l={l} liked={liked.includes(l.id)} onLike={onLike} selected={l.id === selectedId} onSelect={setSelectedId} onOpen={openListing} on3d={setView3d} fair={l.fair} />
              ))}
            </div>
            {items.length < total && (
              <div className="center more">
                <button className="btn btn--outline" disabled={loadingMore} onClick={loadMoreGrid}>
                  {loadingMore ? 'Загружаем…' : `Показать ещё ${Math.min(GRID_PAGE, total - items.length)} из ${total - items.length}`}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="split">
            <div className="split__list">
              {items.map((l) => (
                <ListingRow key={l.id} l={l} liked={liked.includes(l.id)} onLike={onLike} selected={l.id === selectedId} onSelect={setSelectedId} onHover={setHoverId} on3d={setView3d} fair={l.fair} />
              ))}
              <div className="pager">
                <span>Показано {(page - 1) * MAP_PAGE + 1}–{Math.min(page * MAP_PAGE, total)} из {total}</span>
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
            </div>
            <SearchMap listings={combinedMapItems} selectedId={selectedId} hoverId={hoverId} onSelect={setSelectedId} onOpen={openListing} onMoved={handleMapMoved} />
          </div>
        )}
      </div>

      <Storage3DModal
        open={!!view3d}
        listing={view3d}
        initialText={filters.q}
        onClose={() => setView3d(null)}
        subtitle={filters.q ? `Вещи из поиска: «${filters.q}». Проверьте результат расстановки или добавьте вещи из каталога.` : undefined}
      />

      {modal && <FiltersModal
        open={modal}
        filters={filters}
        bbox={view === 'map' ? bbox : undefined}
        onClose={() => setModal(false)}
        onApply={(f) => { setModal(false); update(f) }}
      />}
    </div>
  )
}
