 
 

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash']
const MAX_BODY = 6 * 1024 * 1024
const MAX_IMAGES = 4

const WALLS = ['brick', 'metal', 'plaster', 'concrete', 'wood']
const FLOORS = ['concrete', 'tile', 'laminate', 'wood', 'asphalt']
const DOORS = ['roll-up', 'swing-gate', 'door', 'container-doors']
const LIGHTS = ['warm', 'cold']

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['wall_material', 'wall_color', 'floor_material', 'floor_color', 'door', 'shelves', 'window', 'light', 'aspect', 'ceiling_height_m', 'objects', 'summary'],
  properties: {
    wall_material: { type: 'string', enum: WALLS },
    wall_color: { type: 'string', description: 'HEX вида #a1b2c3 — основной цвет стен' },
    floor_material: { type: 'string', enum: FLOORS },
    floor_color: { type: 'string', description: 'HEX вида #a1b2c3 — основной цвет пола' },
    door: { type: 'string', enum: DOORS },
    shelves: { type: 'boolean' },
    window: { type: 'boolean' },
    light: { type: 'string', enum: LIGHTS },
    aspect: { type: 'number', description: 'Отношение глубины к ширине помещения, например 2 для гаража 3×6' },
    ceiling_height_m: { type: 'number' },
    objects: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
}

const PROMPT = (type, area, height) => `Это фотографии помещения для хранения вещей (${type}${area ? `, ${area} м²` : ''}${height ? `, потолок ${height} м` : ''}), которое сдают в аренду.
Определи по фото, как выглядит помещение изнутри, чтобы построить его упрощённую 3D-модель:
- wall_material и wall_color — материал и основной цвет стен (HEX);
- floor_material и floor_color — материал и основной цвет пола (HEX);
- door — тип входа: roll-up (рольставня), swing-gate (распашные гаражные ворота), door (обычная дверь), container-doors (двери морского контейнера);
- shelves — есть ли стеллажи или полки; window — есть ли окно; light — тёплый или холодный свет;
- aspect — примерное отношение глубины к ширине (1–4); ceiling_height_m — высота потолка, если можно оценить, иначе 0;
- objects — до 6 заметных предметов или деталей на фото, по-русски, коротко;
- summary — одно предложение по-русски: что видно на фото.
Если на фото не помещение — всё равно заполни поля наиболее вероятными значениями и напиши об этом в summary.`

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > MAX_BODY) { reject(new Error('Слишком большие фото')); req.destroy() } else chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function send(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

async function askGemini({ apiKey, model, images, prompt }) {
  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
    body: JSON.stringify({
      model,
      input: [{ type: 'text', text: prompt }, ...images.map((data) => ({ type: 'image', data, mime_type: 'image/jpeg' }))],
      store: false,
      response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA },
    }),
    signal: AbortSignal.timeout(20000),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(json.error?.message || `Gemini ответил ${res.status}`)
    err.retryable = res.status === 429 || res.status >= 500 || res.status === 404
    throw err
  }
  const out = (json.steps || []).filter((s) => s.type === 'model_output').flatMap((s) => s.content || []).find((c) => c.type === 'text')
  if (!out) throw new Error('Пустой ответ модели')
  return JSON.parse(out.text)
}

const pick = (v, list, def) => (list.includes(v) ? v : def)
const hex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : '')
const num = (v, lo, hi) => (Number.isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Number(v) : 0)

function normalize(ai) {
  return {
    wall_material: pick(ai.wall_material, WALLS, 'plaster'),
    wall_color: hex(ai.wall_color),
    floor_material: pick(ai.floor_material, FLOORS, 'concrete'),
    floor_color: hex(ai.floor_color),
    door: pick(ai.door, DOORS, 'door'),
    shelves: !!ai.shelves,
    window: !!ai.window,
    light: pick(ai.light, LIGHTS, 'cold'),
    aspect: num(ai.aspect, 0.5, 6),
    ceiling_height_m: num(ai.ceiling_height_m, 1.6, 6),
    objects: (Array.isArray(ai.objects) ? ai.objects : []).filter((o) => typeof o === 'string').map((o) => o.slice(0, 60)).slice(0, 6),
    summary: typeof ai.summary === 'string' ? ai.summary.slice(0, 300) : '',
  }
}

export default function visionPlugin(env) {
  const apiKey = env.GEMINI_API_KEY
  const preferred = env.GEMINI_VISION_MODEL || env.GEMINI_MODEL

  const handle = async (req, res) => {
    if (req.method !== 'POST') return send(res, 405, { error: 'Только POST' })
    if (!apiKey) return send(res, 200, { ai: null, aiError: 'no_key' })
    let body
    try {
      body = JSON.parse(await readBody(req))
    } catch (e) {
      return send(res, 400, { error: e.message || 'Некорректный JSON' })
    }
    const images = (Array.isArray(body.images) ? body.images : []).filter((s) => typeof s === 'string' && s.length < 1.5e6).slice(0, MAX_IMAGES)
    if (!images.length) return send(res, 400, { error: 'Нет фото' })
    const prompt = PROMPT(String(body.type || 'помещение').slice(0, 40), num(body.area, 0.5, 1000), num(body.height, 1, 10))

    const models = [preferred, ...MODELS].filter((m, i, a) => m && a.indexOf(m) === i)
    let last
    for (const model of models) {
      try {
        const ai = normalize(await askGemini({ apiKey, model, images, prompt }))
        return send(res, 200, { ai, model: `Gemini · ${model}` })
      } catch (e) {
        last = e
        if (!e.retryable && e.name !== 'TimeoutError') break
      }
    }
    send(res, 200, { ai: null, aiError: last?.message || 'ИИ недоступен' })
  }

  return {
    name: 'storage-spaces-vision',
    configureServer(server) {
      server.middlewares.use('/api/room3d', (req, res) => {
        handle(req, res).catch((e) => send(res, 500, { error: e.message }))
      })
    },
  }
}
