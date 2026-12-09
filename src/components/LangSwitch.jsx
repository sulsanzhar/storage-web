const LANGS = ['RU', 'KZ', 'EN']

export default function LangSwitch({ value, onChange, dark = false }) {
  return (
    <div className={`lang ${dark ? 'lang--dark' : ''}`} role="group" aria-label="Язык">
      {LANGS.map((l) => (
        <button key={l} className={value === l ? 'is-active' : ''} aria-pressed={value === l} onClick={() => onChange(l)}>
          {l}
        </button>
      ))}
    </div>
  )
}
