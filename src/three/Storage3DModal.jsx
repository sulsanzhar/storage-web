import { lazy, Suspense, useMemo } from 'react'
import { Loader2, Rotate3d, X } from 'lucide-react'
import Modal from '../components/Modal'
import { roomFromListing } from './room'

 
export const StorageViewer = lazy(() => import('./StorageViewer'))

export function ViewerFallback() {
  return <div className="v3d__loading"><Loader2 size={22} className="spin" /> Загружаем 3D…</div>
}

export default function Storage3DModal({ open, onClose, listing, room: roomProp, title, subtitle, initialText, initialItems, editable = true }) {
  const room = useMemo(() => roomProp || (listing ? roomFromListing(listing) : null), [roomProp, listing])
  if (!room) return null
  return (
    <Modal open={open} onClose={onClose} labelledBy="v3d-title" className="modal--3d">
      <div className="modal__head v3d__head">
        <span className="v3d__badge"><Rotate3d size={20} /></span>
        <div className="modal__titles">
          <h2 id="v3d-title">{title || `3D-вид: ${listing?.title}`}</h2>
          <p>{subtitle || 'Модель построена по площади и типу помещения. Добавьте свои вещи и проверьте, поместятся ли они.'}</p>
        </div>
        <button className="modal__close modal__close--inline" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      </div>
      {open && (
        <Suspense fallback={<ViewerFallback />}>
          <StorageViewer room={room} initialText={initialText} initialItems={initialItems} editable={editable} />
        </Suspense>
      )}
    </Modal>
  )
}
