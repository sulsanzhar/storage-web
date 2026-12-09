import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Box, Calendar, Check, ChevronLeft, ChevronRight, LayoutGrid, Loader2, Map as MapIcon, MapPin, RotateCcw,
  Scan, Search, SlidersHorizontal, Sparkles, Wallet,
} from 'lucide-react'
import Dropdown from '../components/Dropdown'
import { CornerOrnament } from '../components/Ornament'
import { useToast } from '../components/Toast'
import { AREA_OPTIONS, LISTINGS, LOCATIONS, PRICE_OPTIONS, TERM_OPTIONS, TYPE_OPTIONS } from './listings'
import {
  applyFilters, cityIn, countAdvanced, countQuick, EMPTY_FILTERS, emptyReason, filtersFromParams, filtersToParams,
  needFromQuery, placesWord, relaxations, sortListings,
} from './filters'
import FilterChip from './FilterChip'
import FiltersModal from './FiltersModal'
import SearchMap from './SearchMap'
import { ListingCard, ListingRow, SkeletonCard } from './ListingCard'
import Storage3DModal from '../three/Storage3DModal'
import { fairPrice } from '../ml/priceModel'
import { scoreFor, userProfile } from '../ml/recommend'

const GRID_PAGE = 12
const MAP_PAGE = 4
const LOADING_MS = 650
const RELAX_ICONS = { wallet: Wallet, scan: Scan, grid: LayoutGrid, calendar: Calendar, sliders: SlidersHorizontal }

function pageList(current, total) {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)
  if (current <= 3) return [1, 2, 3, '…', total]
  if (current >= total - 2) return [1, '…', total - 2, total - 1, total]
  return [1, '…', current, '…', total]
}

export default function SearchPage({ liked, onLike }) {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [filters, setFilters] = useState(() => filtersFromParams(params))
  const [view, setView] = useState(params.get('view') === 'map' ? 'map' : 'grid')
  const [near, setNear] = useState(params.get('near') !== '0')
  const [draftQ, setDraftQ] = useState(filters.q)
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [selectedId, setSelectedId] = useState(1)
  const [hoverId, setHoverId] = useState(null)
  const [gridCount, setGridCount] = useState(GRID_PAGE)
  const [page, setPage] = useState(1)
  const [view3d, setView3d] = useState(null)
  const [forYou, setForYou] = useState(false)
  const timer = useRef(null)

  const profile = useMemo(() => userProfile(liked), [liked])
  const results = useMemo(() => {
    const list = sortListings(applyFilters(LISTINGS, filters), near)
    if (!forYou || !profile) return list
    return [...list].sort((a, b) => scoreFor(profile, b) - scoreFor(profile, a))
  }, [filters, near, forYou, profile])
  const need = useMemo(() => needFromQuery(filters.q), [filters.q])

  const reload = () => {
    clearTimeout(timer.current)
    setLoading(true)
    timer.current = setTimeout(() => setLoading(false), LOADING_MS)
  }

  useEffect(() => {
    reload()
    return () => clearTimeout(timer.current)
  }, [])

  useEffect(() => {
    setParams(filtersToParams(filters, view, near), { replace: true })
  }, [filters, view, near, setParams])

  const update = (patch) => {
    setFilters((f) => ({ ...f, ...patch }))
    setGridCount(GRID_PAGE)
    setPage(1)
    reload()
  }

  useEffect(() => {
    if (results.length && !results.some((l) => l.id === selectedId)) setSelectedId(results[0].id)
  }, [results, selectedId])

  const submit = (e) => {
    e.preventDefault()
    update({ q: draftQ.trim() })
  }

  const resetAll = () => {
    setDraftQ('')
    update({ ...EMPTY_FILTERS, loc: filters.loc })
  }

  const navigate = useNavigate()
  const openListing = (l) => navigate(`/listing/${l.id}`)

  const typeValue = filters.types.length ? filters.types.join(', ') : 'Любой'
  const areaOpt = AREA_OPTIONS.find((o) => o.id === filters.area)
  const termOpt = TERM_OPTIONS.find((o) => o.id === filters.term)
  const priceOpt = PRICE_OPTIONS.find((o) => o.id === filters.price)
  const badge = countQuick(filters) + countAdvanced(filters)
  const anyFilter = badge > 0 || filters.q

  const suggestions = results.length ? [] : relaxations(LISTINGS, filters)
  const totalPages = Math.max(1, Math.ceil(results.length / MAP_PAGE))
  const pageItems = results.slice((page - 1) * MAP_PAGE, page * MAP_PAGE)
  const mapItems = useMemo(() => {
    const ids = new Set([...results.slice(0, 12), ...pageItems].map((l) => l.id))
    return results.filter((l) => ids.has(l.id))
  }, [results, pageItems])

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
          {anyFilter && <button className="link-btn" onClick={resetAll}>Сбросить всё</button>}
        </div>

        {need && (
          <p className="need-hint">
            <Sparkles size={15} /> Для «{filters.q}» нужно около {need.low}–{need.high} м² — показываем помещения от {need.low} м²
            <button onClick={() => { setDraftQ(''); update({ q: '' }) }}>Убрать</button>
          </p>
        )}

        <div className="results-head">
          <h1 aria-live="polite">
            {loading ? <><Loader2 size={22} className="spin text-blue" /> Ищем места…</> : `${results.length} ${placesWord(results.length)} в ${cityIn(filters.loc)}`}
          </h1>
          <div className="results-tools">
            <label className="near">
              <input type="checkbox" checked={near} onChange={(e) => setNear(e.target.checked)} />
              <span className="box">{near && <Check size={12} strokeWidth={3} />}</span>
              Сначала ближе
            </label>
            {profile && (
              <label className="near near--ml" title="ML-рекомендации по вашему избранному">
                <input type="checkbox" checked={forYou} onChange={(e) => { setForYou(e.target.checked); setPage(1) }} />
                <span className="box">{forYou && <Check size={12} strokeWidth={3} />}</span>
                <Sparkles size={14} /> Для вас
              </label>
            )}
            <div className="seg" role="tablist" aria-label="Вид">
              <button role="tab" aria-selected={view === 'grid'} className={view === 'grid' ? 'is-active' : ''} onClick={() => setView('grid')}>
                <LayoutGrid size={16} /> Список
              </button>
              <button role="tab" aria-selected={view === 'map'} className={view === 'map' ? 'is-active' : ''} onClick={() => setView('map')}>
                <MapIcon size={16} /> Карта
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="lgrid">
            {Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : results.length === 0 ? (
          <div className="empty">
            <span className="empty__icon"><Search size={30} /></span>
            <h2>По вашим фильтрам ничего не найдено</h2>
            <p>{emptyReason(filters)}</p>
            <div className="empty__actions">
              <button className="btn btn--primary" onClick={resetAll}><RotateCcw size={18} /> Сбросить фильтры</button>
              <button className="btn btn--outline" onClick={() => { setView('map'); resetAll() }}><MapIcon size={18} /> Показать на карте</button>
            </div>
            {suggestions.length > 0 && <div className="empty__try">
              <span>Попробуйте:</span>
              {suggestions.map((r) => {
                const RIcon = RELAX_ICONS[r.icon]
                return <button key={r.label} onClick={() => update(r.patch)}><RIcon size={15} /> {r.label}</button>
              })}
            </div>}
          </div>
        ) : view === 'grid' ? (
          <>
            <div className="lgrid">
              {results.slice(0, gridCount).map((l) => (
                <ListingCard key={l.id} l={l} liked={liked.includes(l.id)} onLike={onLike} selected={l.id === selectedId} onSelect={setSelectedId} onOpen={openListing} on3d={setView3d} fair={fairPrice(l)} />
              ))}
            </div>
            {gridCount < results.length && (
              <div className="center more">
                <button className="btn btn--outline" onClick={() => setGridCount((c) => c + GRID_PAGE)}>
                  Показать ещё {Math.min(GRID_PAGE, results.length - gridCount)} из {results.length - gridCount}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="split">
            <div className="split__list">
              {pageItems.map((l) => (
                <ListingRow key={l.id} l={l} liked={liked.includes(l.id)} onLike={onLike} selected={l.id === selectedId} onSelect={setSelectedId} onHover={setHoverId} on3d={setView3d} fair={fairPrice(l)} />
              ))}
              <div className="pager">
                <span>Показано {(page - 1) * MAP_PAGE + 1}–{Math.min(page * MAP_PAGE, results.length)} из {results.length}</span>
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
            <SearchMap listings={mapItems} selectedId={selectedId} hoverId={hoverId} onSelect={setSelectedId} onOpen={openListing} onMoved={reload} />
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

      <FiltersModal
        open={modal}
        filters={filters}
        onClose={() => setModal(false)}
        onApply={(f) => { setModal(false); update(f) }}
      />
    </div>
  )
}
