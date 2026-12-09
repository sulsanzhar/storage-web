// Mapping between the wizard form (listingForm.js) and the owner listings API (Amirzhan module).
import { photoKeyOf } from '../ml/generateRoom'
import { formatPrice } from '../app/spaceFit'
import { emptyForm, STEPS, typeOf } from './listingForm'

export const FORM_KEYS = [
  'type', 'title', 'city', 'district', 'address', 'area', 'height', 'price', 'minTerm', 'amen',
  'owner', 'phone', 'email', 'hours', 'channels', 'access', 'hidePhone',
]

export const formKeyOf = (f) => `${f.type}|${f.area}|${f.height}`

export function photoFromServer(p) {
  return { id: p.mediaId, mediaId: p.mediaId, url: p.url, name: p.name, status: 'done', progress: 100 }
}

/** Server model → wizard model3d. Freshness keys are re-derived so the UI and the server agree. */
export function modelFromServer(m, form) {
  if (!m) return null
  return {
    ...m,
    createdAt: Date.parse(m.createdAt) || Date.now(),
    photoKey: m.stale ? 'stale' : photoKeyOf(form),
    formKey: m.stale ? 'stale' : formKeyOf(form),
  }
}

export function formFromServer(listing, user) {
  const form = { ...emptyForm(user), ...listing.form, confirm: false }
  form.photos = listing.photos.map(photoFromServer)
  form.model3d = modelFromServer(listing.model3d, form)
  return form
}

/** Autosave payload. Photo order is sent only when no upload is in flight. */
export function toPatch(form, step) {
  const payload = {
    form: Object.fromEntries(FORM_KEYS.map((k) => [k, form[k]])),
    currentStep: Math.min(step, 3),
  }
  if (!form.photos.some((p) => p.status === 'uploading')) {
    payload.photos = form.photos.filter((p) => p.status === 'done' && p.mediaId).map((p) => p.mediaId)
  }
  return payload
}

const pad = (n) => String(n).padStart(2, '0')
const hhmm = (iso) => {
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const isToday = (iso) => new Date(iso).toDateString() === new Date().toDateString()

function metaOf(l) {
  const f = l.form
  return `${typeOf(f.type)?.tag || 'Помещение'} · ${f.area || '—'} м² · ${f.price ? formatPrice(f.price) : '—'} ₸ / мес · ${f.address || 'адрес не указан'}`
}

/** Server listing → card for «Мои объявления» (shape used by MyListingCard). */
export function cardFromServer(l) {
  const ins = l.insights || {}
  const status = l.status === 'published' && ins.tenant ? 'rented' : l.status
  const photos = l.photos.length
  const step = Math.min(l.check?.firstStep ?? l.currentStep ?? 0, 3)
  return {
    id: l.id,
    listingId: ['published', 'rented', 'hidden'].includes(status) ? l.id : null,
    status,
    title: l.form.title.trim() || 'Новое объявление без названия',
    meta: status === 'draft'
      ? `Последнее изменение: ${isToday(l.updatedAt) ? 'сегодня' : new Date(l.updatedAt).toLocaleDateString('ru-RU')}, ${hhmm(l.updatedAt)} · ${photos ? `${photos} фото` : 'фото не добавлены'}`
      : metaOf(l),
    img: l.coverUrl,
    has3d: !!l.model3d,
    modelStale: !!l.model3d?.stale,
    views: ins.views ?? l.viewsCount ?? 0,
    favs: ins.favorites ?? 0,
    requests: ins.requests || [],
    tenant: ins.tenant?.name || null,
    tenantUserId: ins.tenant?.userId || null,
    until: ins.tenant?.until || null,
    step,
    steps: 4,
    next: STEPS[step],
    sentAt: l.submittedAt ? Date.parse(l.submittedAt) : null,
    reasons: l.moderation?.decision === 'rejected' ? l.moderation.reasons : [],
    comment: l.moderation?.decision === 'rejected' ? l.moderation.comment : '',
    moderator: l.moderation?.moderator || 'Модератор',
    wasPublished: l.wasPublished,
    raw: l,
  }
}
