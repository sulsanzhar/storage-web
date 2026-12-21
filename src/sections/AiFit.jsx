import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Box, Search, Send, Sparkles } from 'lucide-react'
import { useI18n } from '../i18n'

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
  const { t } = useI18n()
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
            <h2>{t('aifit.title')}</h2>
            <p>{t('aifit.sub')}</p>
            <ol className="ai__steps">
              <li>{t('aifit.s1')}</li>
              <li>{t('aifit.s2')}</li>
              <li>{t('aifit.s3')}</li>
            </ol>
            <a href="#ai-input" className="btn btn--white">
              <Sparkles size={18} /> {t('aifit.pickBtn')}
            </a>
          </div>

          <div className="ai__card">
            <div className="ai__card-head">
              <span className="ai-dot ai-dot--xl"><Sparkles size={18} /></span>
              <span>
                <strong>AI Space Fit</strong>
                <small>{t('aifit.cardSub')}</small>
              </span>
              <span className="online">{t('aifit.online')}</span>
            </div>

            <form onSubmit={submit}>
              <label htmlFor="ai-input" className="ai__label">{t('aifit.inputLabel')}</label>
              <div className="ai__input">
                <input
                  id="ai-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t('aifit.placeholder')}
                />
                <button type="submit" aria-label={t('aifit.pickBtn')}><Send size={18} /></button>
              </div>
            </form>

            {result ? (
              <>
                <p className="ai__label">{t('aifit.recognized')}</p>
                <ul className="ai__chips">
                  {result.found.map((f, i) => (
                    <li key={i}>{f.box ? <Box size={13} /> : <span className="dot" />}{f.label}</li>
                  ))}
                </ul>

                <div className="ai__result">
                  <span className="ai__result-label"><Sparkles size={15} /> {t('aifit.recSize')}</span>
                  <strong>{t('aifit.aboutSize', { low: result.low, high: result.high })}</strong>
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
                  <Link
                    to={`/search?area=${result.high <= 5 ? 'lt5' : result.low <= 20 ? '5-20' : result.low <= 40 ? '20-40' : 'gt40'}`}
                    className="btn btn--primary btn--sm"
                  >
                    <Search size={17} /> {t('aifit.findPlaces', { low: result.low, high: result.high })} <ArrowRight size={17} />
                  </Link>
                  <span>{t('aifit.nearby', { n: result.matches })}</span>
                </div>
              </>
            ) : (
              <p className="ai__empty">{t('aifit.empty')}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
