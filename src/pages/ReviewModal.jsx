import { useRef, useState } from 'react'
import { Camera, Lock, Send, ShieldCheck, Sparkles, Star, Sun, User, X } from 'lucide-react'
import Modal from '../components/Modal'
import Avatar from '../components/Avatar'
import Icon from '../components/Icon'
import { details, fmtDate, getListing } from './rentalData'

const LABELS = ['', 'Ужасно', 'Плохо', 'Нормально', 'Хорошо', 'Отлично']
const LIKES = [
  { id: 'dry', label: 'Сухо и тепло', Icon: Sun },
  { id: 'access', label: 'Удобный подъезд', Icon: (p) => <Icon name="garage" {...p} /> },
  { id: 'owner', label: 'Вежливый владелец', Icon: User },
  { id: 'clean', label: 'Чистота', Icon: Sparkles },
  { id: 'lock', label: 'Надёжный замок', Icon: Lock },
  { id: 'security', label: 'Охрана', Icon: ShieldCheck },
]
const MAX_TEXT = 1000
const MAX_PHOTOS = 3

export default function ReviewModal({ rental, onClose, onSubmit }) {
  const [stars, setStars] = useState(0)
  const [hover, setHover] = useState(0)
  const [likes, setLikes] = useState([])
  const [text, setText] = useState('')
  const [photos, setPhotos] = useState([])
  const fileRef = useRef(null)

  if (!rental) return null
  const d = details(getListing(rental.listingId))
  const shown = hover || stars

  const toggle = (id) => setLikes((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))
  const addPhotos = (files) => {
    const items = [...files]
      .filter((f) => f.type.startsWith('image/'))
      .map((file) => ({ url: URL.createObjectURL(file), file }))
    setPhotos((p) => [...p, ...items].slice(0, MAX_PHOTOS))
  }

  return (
    <Modal open onClose={onClose} labelledBy="review-title" className="review">
      <div className="review__head">
        <div>
          <h2 id="review-title">Как прошла ваша аренда?</h2>
          <p>Отзыв увидят другие арендаторы на странице склада</p>
        </div>
        <button className="modal__close modal__close--inline" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      </div>

      <div className="review__item">
        <img src={d.img} alt="" />
        <div>
          <strong>{d.title}</strong>
          <small>{d.address} · {fmtDate(rental.start).slice(0, 5)} – {fmtDate(rental.end)}</small>
          <span className="review__owner"><Avatar name={d.owner.name} className="avatar--mini" tone="teal" /> Владелец: {d.owner.short}</span>
        </div>
      </div>

      <div className="review__rating">
        <p>Общая оценка</p>
        <span className={`review__label ${stars ? '' : 'is-empty'}`}>{shown ? `${shown} — ${LABELS[shown]}` : 'Выберите оценку'}</span>
        <div className="review__stars" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Оценка">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} role="radio" aria-checked={stars === n} className={n <= shown ? 'is-on' : ''} onMouseEnter={() => setHover(n)} onClick={() => setStars(n)} aria-label={`${n} — ${LABELS[n]}`}>
              <Star size={40} />
            </button>
          ))}
        </div>
        <div className="review__scale"><span>1 — Ужасно</span><span>5 — Отлично</span></div>
      </div>

      <p className="review__sub">Что понравилось</p>
      <div className="review__likes">
        {LIKES.map((l) => (
          <button key={l.id} className={likes.includes(l.id) ? 'is-on' : ''} aria-pressed={likes.includes(l.id)} onClick={() => toggle(l.id)}>
            <l.Icon size={15} /> {l.label}
          </button>
        ))}
      </div>

      <label className="review__sub" htmlFor="review-text">Расскажите подробнее</label>
      <textarea id="review-text" className="review__text" rows={4} maxLength={MAX_TEXT} value={text} onChange={(e) => setText(e.target.value)} placeholder="Расскажите, что вам понравилось или что можно улучшить…" />
      <p className="review__count">{text.length} / {MAX_TEXT}</p>

      <div className="review__photos">
        {photos.map((item, i) => (
          <div key={item.url} className="thumb thumb--lg">
            <img src={item.url} alt={`Фото ${i + 1}`} />
            <button type="button" aria-label="Удалить фото" onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}><X size={11} strokeWidth={3} /></button>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <button className="thumb thumb--lg thumb--add review__add" onClick={() => fileRef.current?.click()}>
            <Camera size={20} /> {photos.length} / {MAX_PHOTOS}
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = '' }} />
        <small>Фотоотчёт: состояние помещения после выезда (до {MAX_PHOTOS} фото)</small>
      </div>

      <div className="review__actions">
        <button className="btn btn--outline" onClick={onClose}>Оценить позже</button>
        <button className="btn btn--primary" disabled={!stars} onClick={() => onSubmit({ stars, likes, text, photos: photos.map((p) => p.url), files: photos.map((p) => p.file) })}><Send size={17} /> Отправить отзыв</button>
      </div>
    </Modal>
  )
}
