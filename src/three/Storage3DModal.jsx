import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Loader2, Rotate3d, X } from 'lucide-react'
import Modal from '../components/Modal'
import { roomFromListing } from './room'
import { fetchListingDetail } from '../api/catalog'

const isUuid = (id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id || ''))

 
export const StorageViewer = lazy(() => import('./StorageViewer'))

export function ViewerFallback() {
  return <div className="v3d__loading"><Loader2 size={22} className="spin" /> Загружаем 3D…</div>
}

export default function Storage3DModal({ open, onClose, listing, room: roomProp, title, subtitle, initialText, initialItems, editable = true }) {
  // Listings from the API carry the owner's saved model (room + shelves) — the same in every browser.
  // Search cards don't include it, so it is fetched by listingId when the modal opens.
  const [fetched, setFetched] = useState(null)
  const saved = listing?.room3d || (fetched && listing && fetched.id === listing.id ? fetched.room3d : null)
  useEffect(() => {
    if (!open || roomProp || !listing || listing.room3d || !isUuid(listing.id)) return undefined
    const ctrl = new AbortController()
    fetchListingDetail(listing.id, { signal: ctrl.signal })
      .then((d) => setFetched({ id: listing.id, room3d: d?.room3d || null }))
      .catch(() => {})
    return () => ctrl.abort()
  }, [open, roomProp, listing])
  const room = useMemo(() => roomProp || saved?.room || (listing ? roomFromListing(listing) : null), [roomProp, saved, listing])
  const items = initialItems || saved?.fixtures
  if (!room) return null
  return (
    <Modal open={open} onClose={onClose} labelledBy="v3d-title" className="modal--3d">
      <div className="modal__head v3d__head">
        <span className="v3d__badge"><Rotate3d size={20} /></span>
        <div className="modal__titles">
          <h2 id="v3d-title">{title || `3D-вид: ${listing?.title}`}</h2>
          <p>{subtitle || (saved ? 'Модель построена по фото владельца. Добавьте свои вещи и проверьте, поместятся ли они.' : 'Модель построена по площади и типу помещения. Добавьте свои вещи и проверьте, поместятся ли они.')}</p>
        </div>
        <button className="modal__close modal__close--inline" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      </div>
      {open && (
        <Suspense fallback={<ViewerFallback />}>
          <StorageViewer key={saved ? `saved-${saved.version}` : 'default'} room={room} initialText={initialText} initialItems={items} editable={editable} />
        </Suspense>
      )}
    </Modal>
  )
}
