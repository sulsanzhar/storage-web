import { useMemo, useState } from 'react'
import { ArrowRight, Box, Search, Send, Sparkles } from 'lucide-react'

const NUMBER_WORDS = {
  один: 1, одна: 1, одно: 1, два: 2, две: 2, пара: 2, три: 3, четыре: 4, пять: 5,
  шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10,
}

function plural(n, [one, few, many]) {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

const ITEMS = [
  { re: /коробк|короб/, area: 0.2, forms: ['коробка', 'коробки', 'коробок'], icon: true },
  { re: /велосипед|велик/, area: 0.8, forms: ['велосипед', 'велосипеда', 'велосипедов'] },
  { re: /шин|колес|резин/, area: 0.08, forms: ['шина', 'шины', 'шин'], label: 'Зимние шины', defaultCount: 4, set: true },
  { re: /чемодан/, area: 0.15, forms: ['чемодан', 'чемодана', 'чемоданов'] },
  { re: /диван/, area: 2, forms: ['диван', 'дивана', 'диванов'] },
  { re: /шкаф/, area: 1, forms: ['шкаф', 'шкафа', 'шкафов'] },
  { re: /холодильник/, area: 0.6, forms: ['холодильник', 'холодильника', 'холодильников'] },
  { re: /стиральн/, area: 0.5, forms: ['стиральная машина', 'стиральные машины', 'стиральных машин'] },
  { re: /кроват|матрас/, area: 2, forms: ['кровать', 'кровати', 'кроватей'] },
  { re: /стол(?!ь)/, area: 0.8, forms: ['стол', 'стола', 'столов'] },
  { re: /стул/, area: 0.25, forms: ['стул', 'стула', 'стульев'] },
  { re: /лыж|сноуборд/, area: 0.2, forms: ['лыжи', 'лыжи', 'лыж'], label: 'Лыжи' },
  { re: /коляск/, area: 0.4, forms: ['коляска', 'коляски', 'колясок'] },
  { re: /мешк|сумк/, area: 0.12, forms: ['сумка', 'сумки', 'сумок'] },
  { re: /комод|тумб/, area: 0.6, forms: ['комод', 'комода', 'комодов'] },
  { re: /мотоцикл|скутер/, area: 2.2, forms: ['мотоцикл', 'мотоцикла', 'мотоциклов'] },
]

const RANGES = [
  { label: '1–2 м²', max: 2 },
  { label: '3–4 м²', max: 4.5 },
  { label: '5–10 м²', max: 10 },
  { label: '10+ м²', max: Infinity },
]

function analyze(text) {
  const parts = text.toLowerCase().split(/,|;|\sи\s|\n|\./).map((p) => p.trim()).filter(Boolean)
  const found = []
  let area = 0
  for (const part of parts) {
    const item = ITEMS.find((i) => i.re.test(part))
    if (!item) continue
    const num = part.match(/(\d+)/)
    const word = part.split(/\s+/).find((w) => NUMBER_WORDS[w])
    let count = num ? Number(num[1]) : word ? NUMBER_WORDS[word] : item.defaultCount || 1
    if (/×\s*\d|x\s*\d/.test(part)) count = Number(part.match(/[×x]\s*(\d+)/)[1])
    area += item.area * count
    let label
    if (item.set) label = `${item.label} ×${count}`
    else if (item.label) label = item.label
    else if (count === 1) label = item.forms[0][0].toUpperCase() + item.forms[0].slice(1)
    else label = `${count} ${plural(count, item.forms)}`
    found.push({ label, box: item.icon })
  }
  if (!found.length) return null
  const total = area * 1.15
  const low = Math.max(1, Math.floor(total))
  const range = RANGES.findIndex((r) => total <= r.max)
  return {
    found,
    low,
    high: low + 1,
    range,
    matches: Math.max(8, 58 - low * 4),
  }
}

const SAMPLE = '8 коробок, велосипед, зимние шины и два чемодана.'

export default function AiFit() {
  const [draft, setDraft] = useState(SAMPLE)
  const [query, setQuery] = useState(SAMPLE)
  const result = useMemo(() => analyze(query), [query])

  const submit = (e) => {
    e.preventDefault()
    setQuery(draft)
  }

  return (
    <section className="section" id="ai">
      <div className="container">
        <div className="ai">
          <div className="ai__intro">
            <span className="pill pill--white"><Sparkles size={14} /> AI Space Fit</span>
            <h2>Не знаете, сколько места вам нужно?</h2>
            <p>
              Расскажите AI Space Fit, какие вещи планируете хранить, и система поможет определить
              приблизительно необходимую площадь помещения.
            </p>
            <ol className="ai__steps">
              <li>Опишите вещи обычными словами</li>
              <li>AI оценит объём и площадь</li>
              <li>Сразу смотрите подходящие помещения</li>
            </ol>
            <a href="#ai-input" className="btn btn--white">
              <Sparkles size={18} /> Подобрать размер
            </a>
          </div>

          <div className="ai__card">
            <div className="ai__card-head">
              <span className="ai-dot ai-dot--xl"><Sparkles size={18} /></span>
              <span>
                <strong>AI Space Fit</strong>
                <small>Помощник по подбору размера</small>
              </span>
              <span className="online">Онлайн</span>
            </div>

            <form onSubmit={submit}>
              <label htmlFor="ai-input" className="ai__label">Что вы хотите хранить?</label>
              <div className="ai__input">
                <input
                  id="ai-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Например: 5 коробок, диван и велосипед"
                />
                <button type="submit" aria-label="Рассчитать размер"><Send size={18} /></button>
              </div>
            </form>

            {result ? (
              <>
                <p className="ai__label">AI распознал</p>
                <ul className="ai__chips">
                  {result.found.map((f, i) => (
                    <li key={i}>{f.box ? <Box size={13} /> : <span className="dot" />}{f.label}</li>
                  ))}
                </ul>

                <div className="ai__result">
                  <span className="ai__result-label"><Sparkles size={15} /> Рекомендуемый размер</span>
                  <strong>около {result.low}–{result.high} м²</strong>
                  <p>Подойдёт {result.low <= 4 ? 'кладовая или мини-бокс' : result.low <= 10 ? 'небольшой склад или гараж' : 'гараж или складское помещение'}. Учтён запас ~15% для удобного доступа к вещам.</p>
                  <div className="ai__scale">
                    {RANGES.map((r, i) => (
                      <div key={r.label} className={i === result.range ? 'is-active' : ''}>
                        <span />
                        {r.label}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="ai__foot">
                  <a href="#popular" className="btn btn--primary btn--sm">
                    <Search size={17} /> Найти помещения {result.low}–{result.high} м² <ArrowRight size={17} />
                  </a>
                  <span>{result.matches} {plural(result.matches, ['подходящее место', 'подходящих места', 'подходящих мест'])} рядом</span>
                </div>
              </>
            ) : (
              <p className="ai__empty">
                Не удалось распознать вещи. Попробуйте перечислить их через запятую — например:
                «10 коробок, шкаф, холодильник».
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
