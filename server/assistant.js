
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'
const ALMATY_VIEWBOX = '76.70,43.42,77.15,43.10'
const MAX_TEXT = 1000

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['language', 'items', 'types', 'max_price', 'min_area', 'amenities', 'location', 'radius_km', 'summary', 'tip'],
  properties: {
    language: { type: 'string', enum: ['ru', 'kk', 'en'] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'count', 'volume_m3'],
        properties: {
          name: { type: 'string' },
          count: { type: 'integer' },
          volume_m3: { type: 'number' },
        },
      },
    },
    types: { type: 'array', items: { type: 'string', enum: ['Гараж', 'Бокс', 'Кладовая', 'Контейнер', 'Комната', 'Подвал'] } },
    max_price: { type: 'number' },
    min_area: { type: 'number' },
    amenities: { type: 'array', items: { type: 'string', enum: ['heat', 'h24', 'video', 'lift', 'security', 'power'] } },
    location: { type: 'string' },
    radius_km: { type: 'number' },
    summary: { type: 'string' },
    tip: { type: 'string' },
  },
}

const SYSTEM = `Ты — ассистент сервиса аренды мест хранения в Алматы. Пользователь одним сообщением описывает, что хочет хранить и какие у него пожелания. Разбери запрос в JSON по схеме.

- language: язык запроса (ru — русский, kk — казахский, en — английский).
- items: каждая вещь отдельно; name — коротко, на языке запроса, с количеством («2 шкафа»); count — количество; volume_m3 — общий объём всех штук этой вещи с упаковкой (диван ≈ 2.5, шкаф ≈ 2.4, коробка ≈ 0.15, стиральная машина ≈ 0.6, велосипед ≈ 1.2, холодильник ≈ 1, кровать или матрас ≈ 2, комплект из 4 шин ≈ 0.5). Если вещей нет — пустой массив.
- types: только если пользователь сам назвал тип помещения (гараж, бокс, кладовая, контейнер, комната, подвал); иначе пустой массив.
- max_price: верхняя граница цены в тенге за месяц, если названа («до 30 тысяч» → 30000), иначе 0.
- min_area: площадь в м², только если пользователь назвал её сам, иначе 0.
- amenities: только явно упомянутые: heat — отопление, тепло, зимой не мёрзнет; h24 — доступ круглосуточно, 24/7; video — видеонаблюдение, камеры; lift — грузовой лифт; security — охрана; power — розетка, электричество.
- location: место в Алматы, рядом с которым искать, если оно названо в запросе, переписанное по-русски для геокодера: «проспект Абая, Алматы», «ТРЦ MEGA Alma-Ata», «Бостандыкский район, Алматы». Если места нет или пользователь пишет «рядом со мной» — пустая строка.
- radius_km: радиус в км, если назван («в пределах 2 км»), иначе 0.
- summary: одно-два предложения на языке запроса — что понял и что будем искать.
- tip: один практичный совет на языке запроса, как сэкономить место или деньги при хранении этих вещей.`

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > 20000) reject(new Error('Слишком большой запрос'))
    })
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function send(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

async function askGemini(text, { apiKey, model }) {
  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
    body: JSON.stringify({
      model,
      system_instruction: SYSTEM,
      input: text,
      store: false,
      response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA },
    }),
    signal: AbortSignal.timeout(8000),
  })
  const json = await res.json().catch(() => ({}))
  const apiError = Array.isArray(json) ? json[0]?.error : json.error
  if (!res.ok) {
    const err = new Error(apiError?.message || `Gemini ответил ${res.status}`)
    err.retryable = res.status === 429 || res.status >= 500
    throw err
  }
  if (json.status !== 'completed') {
    throw new Error(json.errors?.[0]?.message || `Gemini не завершил ответ (status: ${json.status})`)
  }
  const out = (json.steps || [])
    .filter((st) => st.type === 'model_output')
    .flatMap((st) => st.content || [])
    .find((c) => c.type === 'text')
  if (!out) throw new Error('Пустой ответ модели')
  return JSON.parse(out.text)
}

const FALLBACK_MODELS = ['gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite']

const GEMINI_BUDGET_MS = 15000

async function askWithFallback(text, { apiKey, model }) {
  const models = [model, ...FALLBACK_MODELS.filter((m) => m !== model)]
  const started = Date.now()
  let last
  for (const m of models) {
    if (Date.now() - started > GEMINI_BUDGET_MS) break
    try {
      return { ai: await askGemini(text, { apiKey, model: m }), model: m }
    } catch (e) {
      last = e
      const timeout = e.name === 'TimeoutError' || e.name === 'AbortError'
      if (!e.retryable && !timeout) throw e
    }
  }
  throw new Error(`все модели перегружены (${last.message})`)
}

const COMPATIBLE = [
  { id: 'groq', name: 'Groq', url: 'https://api.groq.com/openai/v1/chat/completions', model: 'openai/gpt-oss-120b' },
  { id: 'cerebras', name: 'Cerebras', url: 'https://api.cerebras.ai/v1/chat/completions', model: 'gpt-oss-120b' },
  { id: 'mistral', name: 'Mistral', url: 'https://api.mistral.ai/v1/chat/completions', model: 'ministral-14b-latest' },
  { id: 'openrouter', name: 'OpenRouter', url: 'https://openrouter.ai/api/v1/chat/completions', model: 'openrouter/free' },
]

async function askCompatible(text, { url, apiKey, model }, strict = true) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: `${SYSTEM}\n\nОтветь только JSON-объектом по схеме:\n${JSON.stringify(SCHEMA)}` },
        { role: 'user', content: text },
      ],
      response_format: strict
        ? { type: 'json_schema', json_schema: { name: 'storage_request', strict: true, schema: SCHEMA } }
        : { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(12000),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const message = json.error?.message || (typeof json.detail === 'string' ? json.detail : '') || json.message || `ответ ${res.status}`
    if (strict && res.status === 400 && /schema|response_format|json/i.test(message)) return askCompatible(text, { url, apiKey, model }, false)
    throw new Error(message)
  }
  const content = json.choices?.[0]?.message?.content
  if (!content) throw new Error('пустой ответ модели')
  return JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, ''))
}

const LANGS = SCHEMA.properties.language.enum
const TYPES = SCHEMA.properties.types.items.enum
const AMENITIES = SCHEMA.properties.amenities.items.enum
const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)
const str = (v) => (typeof v === 'string' ? v.trim() : '')

function normalize(ai) {
  if (!ai || typeof ai !== 'object') throw new Error('ответ не похож на JSON-объект')
  return {
    language: LANGS.includes(ai.language) ? ai.language : 'ru',
    items: (Array.isArray(ai.items) ? ai.items : [])
      .map((i) => ({ name: str(i?.name).slice(0, 80), count: Math.max(1, Math.round(num(i?.count)) || 1), volume_m3: Math.min(100, num(i?.volume_m3)) }))
      .filter((i) => i.name && i.volume_m3 > 0)
      .slice(0, 30),
    types: (Array.isArray(ai.types) ? ai.types : []).filter((t) => TYPES.includes(t)),
    max_price: num(ai.max_price),
    min_area: Math.min(500, num(ai.min_area)),
    amenities: (Array.isArray(ai.amenities) ? ai.amenities : []).filter((a) => AMENITIES.includes(a)),
    location: str(ai.location).slice(0, 200),
    radius_km: Math.min(50, num(ai.radius_km)),
    summary: str(ai.summary).slice(0, 500),
    tip: str(ai.tip).slice(0, 300),
  }
}

function buildProviders(env) {
  const list = []
  if (env.GEMINI_API_KEY) {
    const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
    list.push({ name: 'Gemini', ask: async (text) => {
      const r = await askWithFallback(text, { apiKey: env.GEMINI_API_KEY, model })
      return { ai: r.ai, model: r.model }
    } })
  }
  for (const p of COMPATIBLE) {
    const apiKey = env[`${p.id.toUpperCase()}_API_KEY`]
    if (!apiKey) continue
    const model = env[`${p.id.toUpperCase()}_MODEL`] || p.model
    list.push({ name: p.name, ask: async (text) => {
      let last
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return { ai: await askCompatible(text, { url: p.url, apiKey, model }), model }
        } catch (e) {
          last = e
          if (!/пустой ответ|JSON|429|5\d\d|timeout|aborted/i.test(`${e.name} ${e.message}`)) break
        }
      }
      throw last
    } })
  }
  return list
}

const HEDGE_MS = 5000
const TOTAL_MS = 25000

function askAny(text, providers) {
  return new Promise((resolve, reject) => {
    const errors = []
    let next = 0
    let running = 0
    let done = false
    let timer
    const deadline = setTimeout(() => {
      if (done) return
      done = true
      clearTimeout(timer)
      reject(new Error('ИИ не ответил за 25 секунд'))
    }, TOTAL_MS)

    const launch = () => {
      if (done || next >= providers.length) return
      const p = providers[next++]
      running++
      clearTimeout(timer)
      timer = setTimeout(launch, HEDGE_MS)
      p.ask(text)
        .then(({ ai, model }) => {
          if (done) return
          const clean = normalize(ai)
          done = true
          clearTimeout(timer)
          clearTimeout(deadline)
          resolve({ ai: clean, model: `${p.name} · ${model}` })
        })
        .catch((e) => {
          errors.push(`${p.name}: ${e.message}`)
          running--
          if (done) return
          if (next < providers.length) launch()
          else if (running === 0) {
            done = true
            clearTimeout(timer)
            clearTimeout(deadline)
            reject(new Error(`ИИ сейчас недоступен — ${errors.join('; ')}`))
          }
        })
    }
    launch()
  })
}

const geoCache = new Map()

const expand = (s) => s
  .replace(/(^|\s)ул\.\s*/g, '$1улица ')
  .replace(/(^|\s)пр\.\s*/g, '$1проспект ')
  .replace(/(^|\s)мкр\.\s*/g, '$1микрорайон ')

async function geocode(query) {
  const q = /алмат/i.test(query) ? expand(query) : `${expand(query)}, Алматы`
  if (geoCache.has(q)) return geoCache.get(q)
  const url = new URL(NOMINATIM_URL)
  url.search = new URLSearchParams({ q, format: 'json', limit: '1', countrycodes: 'kz', viewbox: ALMATY_VIEWBOX, bounded: '1', 'accept-language': 'ru' })
  const res = await fetch(url, { headers: { 'User-Agent': 'storage-spaces-demo/0.1' }, signal: AbortSignal.timeout(8000) })
  const [hit] = res.ok ? await res.json() : []
  const point = hit ? { lat: +hit.lat, lng: +hit.lon, label: query } : null
  geoCache.set(q, point)
  return point
}

export default function assistantPlugin(env) {
  const providers = buildProviders(env)

  const handle = async (req, res) => {
    if (req.method !== 'POST') return send(res, 405, { error: 'Только POST' })
    let body
    try {
      body = JSON.parse(await readBody(req))
    } catch {
      return send(res, 400, { error: 'Некорректный JSON' })
    }
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, MAX_TEXT) : ''
    const address = typeof body.address === 'string' ? body.address.trim().slice(0, 200) : ''
    if (!text) return send(res, 400, { error: 'Пустой запрос' })

    let ai = null
    let aiError = null
    let usedModel = null
    if (!providers.length) aiError = 'no_key'
    else {
      try {
        ({ ai, model: usedModel } = await askAny(text, providers))
      } catch (e) {
        aiError = e.message
      }
    }

    let place = null
    const wanted = address || ai?.location
    if (wanted) {
      try {
        place = await geocode(wanted)
      } catch {
        place = null
      }
    }
    send(res, 200, { ai, aiError, model: usedModel, place, placeQuery: wanted || null })
  }

  return {
    name: 'storage-spaces-assistant',
    configureServer(server) {
      server.middlewares.use('/api/assistant', (req, res) => {
        handle(req, res).catch((e) => send(res, 500, { error: e.message }))
      })
    },
  }
}
