 
 

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Не удалось открыть фото'))
    img.src = url
  })
}

function pixels(img, maxW) {
  const k = Math.min(1, maxW / img.naturalWidth)
  const w = Math.max(8, Math.round(img.naturalWidth * k))
  const h = Math.max(8, Math.round(img.naturalHeight * k))
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(img, 0, 0, w, h)
  return { data: g.getImageData(0, 0, w, h).data, w, h, canvas: c }
}

const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b

 
export function kmeans(points, k = 3, iters = 12) {
  if (points.length <= k) return points.map((p) => ({ color: p, share: 1 / points.length }))
  const cents = [points[Math.floor(points.length / 2)]]
  while (cents.length < k) {
    const d = points.map((p) => Math.min(...cents.map((c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2)))
    const sum = d.reduce((s, v) => s + v, 0) || 1
    let r = Math.random() * sum
    let i = 0
    while ((r -= d[i]) > 0 && i < d.length - 1) i++
    cents.push(points[i])
  }
  let assign = new Array(points.length).fill(0)
  for (let it = 0; it < iters; it++) {
    assign = points.map((p) => {
      let best = 0; let bd = Infinity
      cents.forEach((c, j) => {
        const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2
        if (dd < bd) { bd = dd; best = j }
      })
      return best
    })
    for (let j = 0; j < k; j++) {
      const mine = points.filter((_, i) => assign[i] === j)
      if (mine.length) cents[j] = [0, 1, 2].map((c) => mine.reduce((s, p) => s + p[c], 0) / mine.length)
    }
  }
  return cents
    .map((c, j) => ({ color: c.map(Math.round), share: assign.filter((a) => a === j).length / points.length }))
    .sort((a, b) => b.share - a.share)
}

const toHex = ([r, g, b]) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`

function region(data, w, h, y0, y1, x0 = 0, x1 = 1, step = 3) {
  const pts = []
  for (let y = Math.floor(h * y0); y < Math.floor(h * y1); y += step) {
    for (let x = Math.floor(w * x0); x < Math.floor(w * x1); x += step) {
      const i = (y * w + x) * 4
      pts.push([data[i], data[i + 1], data[i + 2]])
    }
  }
  return pts
}

export async function analyzePhoto(url) {
  const img = await loadImage(url)
  const { data, w, h } = pixels(img, 360)

   
  const gray = new Float32Array(w * h)
  let sum = 0
  for (let i = 0; i < w * h; i++) {
    gray[i] = luma(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
    sum += gray[i]
  }
  const brightness = sum / gray.length
  let varSum = 0
  for (let i = 0; i < gray.length; i++) varSum += (gray[i] - brightness) ** 2
  const contrast = Math.sqrt(varSum / gray.length)

   
  let lapSum = 0; let lapSq = 0; let gx = 0; let gy = 0; let n = 0
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const lap = gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w] - 4 * gray[i]
      lapSum += lap; lapSq += lap * lap
      if (y < h * 0.65) { gx += Math.abs(gray[i + 1] - gray[i - 1]); gy += Math.abs(gray[i + w] - gray[i - w]) }
      n++
    }
  }
  const sharpness = lapSq / n - (lapSum / n) ** 2

  const walls = kmeans(region(data, w, h, 0.08, 0.6, 0.05, 0.95), 3)
  const floor = kmeans(region(data, w, h, 0.78, 1, 0.15, 0.85), 2)
  const stripes = gx / (gy || 1)

  const issues = []
  if (brightness < 70) issues.push('Темно')
  else if (brightness > 225) issues.push('Пересвет')
  if (sharpness < 60) issues.push('Размыто')
  if (Math.max(img.naturalWidth, img.naturalHeight) < 800) issues.push('Низкое разрешение')
  if (contrast < 18) issues.push('Мало деталей')

  return {
    url,
    width: img.naturalWidth,
    height: img.naturalHeight,
    brightness: Math.round(brightness),
    sharpness: Math.round(sharpness),
    wallColor: toHex(walls[0].color),
    floorColor: toHex(floor[0].color),
    palette: walls.map((c) => toHex(c.color)),
    verticalLines: stripes > 1.45,
    horizontalLines: stripes < 0.65,
    issues,
    score: Math.max(0, 100 - issues.length * 25),
  }
}

export async function analyzeAll(urls) {
  const out = []
  for (const u of urls) {
    try { out.push(await analyzePhoto(u)) } catch {   }
  }
  return out
}

 
export async function toJpegBase64(url, maxW = 640) {
  const img = await loadImage(url)
  const { canvas } = pixels(img, maxW)
  return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
}

function median(hexes) {
  if (!hexes.length) return null
  const rgb = hexes.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))
  const pick = (c) => rgb.map((p) => p[c]).sort((a, b) => a - b)[Math.floor(rgb.length / 2)]
  return toHex([pick(0), pick(1), pick(2)])
}

export function summarize(results) {
  return {
    wallColor: median(results.map((r) => r.wallColor)),
    floorColor: median(results.map((r) => r.floorColor)),
    metal: results.filter((r) => r.verticalLines).length > results.length / 2,
    rollUp: results.some((r) => r.horizontalLines),
    warm: results.length ? results.reduce((s, r) => { const c = parseInt(r.wallColor.slice(1, 3), 16) - parseInt(r.wallColor.slice(5, 7), 16); return s + c }, 0) / results.length > 12 : false,
  }
}
