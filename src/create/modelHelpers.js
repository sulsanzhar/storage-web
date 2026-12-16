import { useEffect, useRef } from 'react'
import { photoKeyOf } from '../ml/generateRoom'
import { analyzePhoto } from '../ml/photoAnalysis'

import { formKeyOf } from './listingApi'

export function modelState(f) {
  const m = f.model3d
  if (!m) return 'none'
  if (m.photoKey !== photoKeyOf(f) || m.formKey !== formKeyOf(f)) return 'stale'
  return 'ready'
}

export function usePhotoQuality(photos, setPhotos) {
  const busy = useRef(new Set())
  useEffect(() => {
    photos.forEach((p) => {
      if (p.status !== 'done' || !p.url || p.quality || busy.current.has(p.id)) return
      busy.current.add(p.id)
      analyzePhoto(p.url)
        .then((a) => setPhotos((list) => list.map((x) => (x.id === p.id ? { ...x, quality: { issues: a.issues, score: a.score } } : x))))
        .catch(() => {})
        .finally(() => busy.current.delete(p.id))
    })
  }, [photos, setPhotos])
}
