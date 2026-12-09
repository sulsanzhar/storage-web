// Client side of 3D generation. The browser keeps what needs pixels (photo quality, colours,
// door/metal heuristics); the API (POST /api/room3d) asks Gemini, builds the room with the
// same shared code (src/ml/roomFromAnalysis.js), validates and stores a new model version.
import { listingsApi as api } from '../api/listings'
import { analyzeAll, summarize, toJpegBase64 } from './photoAnalysis'

export const STAGES = ['Анализируем фото', 'ИИ распознаёт помещение', 'Строим 3D-модель']

export async function generateRoom(form, { listingId, onStage, signal } = {}) {
  if (!listingId) throw new Error('черновик ещё не сохранён')
  const photos = form.photos.filter((p) => p.status === 'done' && p.url)

  onStage?.(0)
  const analysis = await analyzeAll(photos.map((p) => p.url))
  const cv = { ...summarize(analysis), analyzed: analysis.length }
  const images = []
  for (const p of photos.slice(0, 4)) {
    try { images.push(await toJpegBase64(p.url)) } catch { /* skip unreadable photo */ }
  }
  if (signal?.aborted) throw new DOMException('aborted', 'AbortError')

  onStage?.(1)
  const res = await api.generateRoom3d({ listingId, images, cv }, signal)

  onStage?.(2)
  return {
    ...res.model3d,
    photos: analysis.map((a) => ({ url: a.url, issues: a.issues, score: a.score })),
    createdAt: Date.parse(res.model3d.createdAt) || Date.now(),
    listingStatus: res.listingStatus,
  }
}

export const photoKeyOf = (form) => form.photos.filter((p) => p.status === 'done' && p.url).map((p) => p.mediaId || p.id).join('|')
