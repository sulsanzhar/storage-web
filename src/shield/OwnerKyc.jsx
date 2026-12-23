import { useEffect, useRef, useState } from 'react'
import { Check, CheckCircle2, CreditCard, IdCard, Loader2, ScanFace, ShieldCheck, X } from 'lucide-react'
import Modal from '../components/Modal'
import { ContractModal, RulesModal } from './ShieldModals'
import './shield.css'

const KYC_KEY = 'storage-spaces-owner-kyc-v1'

export function loadOwnerKyc() {
  try {
    const raw = localStorage.getItem(KYC_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveOwnerKyc(data) {
  try {
    localStorage.setItem(KYC_KEY, JSON.stringify(data))
  } catch {
    const slim = { ...data, selfieUrl: null }
    try { localStorage.setItem(KYC_KEY, JSON.stringify(slim)) } catch {}
    return slim
  }
  return data
}

const cleanDigits = (v) => String(v || '').replace(/\D/g, '')

function formatIin(v) {
  const d = cleanDigits(v).slice(0, 12)
  return [d.slice(0, 6), d.slice(6, 9), d.slice(9)].filter(Boolean).join(' ')
}

function formatIban(v) {
  const raw = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  const normalized = raw.startsWith('KZ') ? raw : `KZ${raw.replace(/^K?Z?/, '')}`
  const body = normalized.slice(0, 2) + normalized.slice(2).replace(/\D/g, '').slice(0, 18)
  return body.replace(/(.{4})/g, '$1 ').trim()
}

function validIban(v) {
  const clean = String(v || '').replace(/\s+/g, '').toUpperCase()
  return /^KZ\d{18}$/.test(clean)
}

function BiometricModal({ open, onClose, iin, onVerified }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [camState, setCamState] = useState('idle') // idle | live | denied
  const [phase, setPhase] = useState('ready') // ready | scanning | done

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }

  useEffect(() => {
    if (!open) {
      stopStream()
      setPhase('ready')
      setCamState('idle')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamState('denied')
      return
    }
    let alive = true
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((stream) => {
        if (!alive) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        setCamState('live')
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream
            videoRef.current.play().catch(() => {})
          }
        })
      })
      .catch(() => {
        if (alive) setCamState('denied')
      })
    return () => {
      alive = false
      stopStream()
    }
  }, [open])

  if (!open) return null

  const startScan = () => {
    setPhase('scanning')
    setTimeout(() => {
      let selfieUrl = null
      const video = videoRef.current
      if (video && video.videoWidth) {
        try {
          const canvas = document.createElement('canvas')
          canvas.width = 240
          canvas.height = 240
          const ctx = canvas.getContext('2d')
          const min = Math.min(video.videoWidth, video.videoHeight)
          const sx = (video.videoWidth - min) / 2
          const sy = (video.videoHeight - min) / 2
          ctx.drawImage(video, sx, sy, min, min, 0, 0, 240, 240)
          selfieUrl = canvas.toDataURL('image/jpeg', 0.72)
        } catch {}
      }
      stopStream()
      setPhase('done')
      setTimeout(() => {
        onVerified({ selfieUrl, verifiedAt: new Date().toISOString() })
        onClose()
      }, 900)
    }, 1800)
  }

  return (
    <Modal open={open} onClose={() => { stopStream(); onClose() }} className="shield-modal">
      <div className="shield-modal__head">
        <div>
          <h2><ScanFace size={19} style={{ verticalAlign: '-3px', marginRight: 6, color: '#1b5cf2' }} /> Биометрическая проверка (демо)</h2>
          <p>ИИН: {iin} · В продакшене сверяется с Digital ID / eGov</p>
        </div>
        <button type="button" className="shield-modal__close" onClick={() => { stopStream(); onClose() }} aria-label="Закрыть"><X size={18} /></button>
      </div>
      <div className="shield-modal__body">
        <div className="bio-stage">
          {camState === 'live' && phase !== 'done' ? (
            <div className={`bio-oval ${phase === 'scanning' ? 'is-scanning' : ''}`}>
              <video ref={videoRef} playsInline muted />
              <div className="bio-ring" />
            </div>
          ) : phase === 'done' ? (
            <div className="bio-done">
              <CheckCircle2 size={54} color="#16865a" />
              <strong>Личность подтверждена!</strong>
              <small>Liveness-проверка пройдена (демо-режим)</small>
            </div>
          ) : (
            <div className="bio-fallback">
              <ScanFace size={46} color="#1b5cf2" />
              <strong>{camState === 'denied' ? 'Камера недоступна или доступ запрещён' : 'Подключаем камеру…'}</strong>
              <small>Для теста на ноутбуке можно нажать кнопку демо-подтверждения ниже.</small>
            </div>
          )}

          {phase === 'scanning' && (
            <p className="bio-hint"><Loader2 size={15} className="spin" /> Проверяем живость лица и привязываем к ИИН…</p>
          )}
          {phase === 'ready' && camState === 'live' && (
            <p className="bio-hint">Поместите лицо в овал при хорошем освещении и нажмите «Начать проверку»</p>
          )}
        </div>
      </div>
      <div className="shield-modal__foot">
        <button type="button" className="btn btn--outline btn--sm" onClick={() => { stopStream(); onClose() }}>Отмена</button>
        {phase === 'ready' && (
          <button type="button" className="btn btn--primary btn--sm" onClick={startScan}>
            <ScanFace size={16} /> {camState === 'live' ? 'Начать проверку' : 'Подтвердить (демо)'}
          </button>
        )}
      </div>
    </Modal>
  )
}

export function OwnerKycBlock({ form, ownerName }) {
  const saved = loadOwnerKyc()
  const [iin, setIin] = useState(saved?.iin || '')
  const [iban, setIban] = useState(saved?.iban || '')
  const [kyc, setKyc] = useState(saved)
  const [error, setError] = useState('')
  const [openBio, setOpenBio] = useState(false)
  const [openContract, setOpenContract] = useState(false)
  const [openRules, setOpenRules] = useState(false)

  const iinOk = cleanDigits(iin).length === 12
  const ibanOk = validIban(iban)
  const isVerified = Boolean(kyc?.verifiedAt && kyc.iin === iin && validIban(kyc.iban))

  const handleOpenBio = () => {
    if (!iinOk) return setError('Введите корректный ИИН (ровно 12 цифр)')
    if (!ibanOk) return setError('Введите счёт IBAN в формате РК: KZ + 18 цифр')
    setError('')
    setOpenBio(true)
  }

  const handleVerified = ({ selfieUrl, verifiedAt }) => {
    const rec = saveOwnerKyc({ iin, iban, selfieUrl, verifiedAt, mode: 'demo-kyc' })
    setKyc(rec)
    setError('')
  }

  const resetKyc = () => {
    setKyc(null)
    try { localStorage.removeItem(KYC_KEY) } catch {}
  }

  return (
    <div className="kyc-box">
      <div className="kyc-box__head">
        <div>
          <h3><ShieldCheck size={17} style={{ verticalAlign: '-3px', marginRight: 6, color: '#16865a' }} /> KYC владельца (демо)</h3>
          <p>ИИН, счёт IBAN и биометрия лица.</p>
        </div>
        {isVerified && (
          <span className="kyc-badge"><Check size={13} strokeWidth={3} /> Подтверждён</span>
        )}
      </div>

      {isVerified ? (
        <div className="kyc-verified">
          {kyc.selfieUrl ? (
            <img src={kyc.selfieUrl} alt="Биометрия" className="kyc-selfie" />
          ) : (
            <span className="kyc-selfie kyc-selfie--icon"><CheckCircle2 size={24} color="#16865a" /></span>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <strong>Лицо и ИИН подтверждены · {kyc.iin}</strong>
            <small>Счёт для выплат: {kyc.iban}</small>
          </div>
          <button type="button" className="link-blue" style={{ fontSize: 12.5 }} onClick={resetKyc}>Пройти заново</button>
        </div>
      ) : (
        <div className="kyc-form">
          <div className="form-grid form-grid--2">
            <label className="ffield">
              <span className="ffield__label">ИИН владельца (12 цифр)</span>
              <span className="input">
                <IdCard size={17} />
                <input
                  value={iin}
                  onChange={(e) => { setIin(formatIin(e.target.value)); setError('') }}
                  inputMode="numeric"
                  placeholder="000000 000 000"
                />
              </span>
            </label>
            <label className="ffield">
              <span className="ffield__label">Именной счёт IBAN (для выплат)</span>
              <span className="input">
                <CreditCard size={17} />
                <input
                  value={iban}
                  onChange={(e) => { setIban(formatIban(e.target.value)); setError('') }}
                  placeholder="KZ00 0000 0000 0000 0000"
                />
              </span>
            </label>
          </div>
          {error && <small className="ffield__error">{error}</small>}
          <div className="kyc-actions">
            <button type="button" className="btn btn--primary btn--sm" onClick={handleOpenBio}>
              <ScanFace size={16} /> Пройти биометрию лица (30 сек)
            </button>
            <span className="kyc-note">Демо-режим: в проде подключается Digital ID / Biometric.Vision</span>
          </div>
        </div>
      )}

      <div className="shield-banner__links" style={{ marginTop: 10 }}>
        <button type="button" onClick={() => setOpenContract(true)}>Договор хранителя (Глава 39 ГК РК)</button>
        <button type="button" onClick={() => setOpenRules(true)}>Правила Storage Shield</button>
      </div>

      <BiometricModal open={openBio} onClose={() => setOpenBio(false)} iin={iin} onVerified={handleVerified} />
      <RulesModal open={openRules} onClose={() => setOpenRules(false)} />
      <ContractModal
        open={openContract}
        onClose={() => setOpenContract(false)}
        data={{
          id: 'OWNER-OFFER',
          listing: { title: form?.title || 'Ваше помещение', address: [form?.city, form?.district, form?.address].filter(Boolean).join(', ') },
          owner: { name: ownerName || form?.owner || 'Владелец' },
          tenant: { fio: 'Будущий арендатор', iin: iin || 'указывается при брони', phone: 'подтверждается по SMS' },
          start: 'дата заезда',
          end: 'по условиям брони',
          months: 1,
          total: Number(String(form?.price || '0').replace(/\D/g, '')) || 0,
        }}
      />
    </div>
  )
}
