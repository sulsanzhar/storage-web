import { useEffect, useRef, useState } from 'react'
import { Camera, Check, CheckCircle2, Download, FileText, Image as ImageIcon, Loader2, Lock, MapPin, PenTool, ShieldCheck, UserCheck, X } from 'lucide-react'
import Modal from '../components/Modal'
import { formatPrice } from '../app/spaceFit'
import { buildContractText, compressImageToDataUrl, saveHandover } from './shieldStorage'
import {
  downloadContractDocx,
  loadContractSignature,
  saveContractSignature,
  sha256Hex,
  signWithNCALayer,
} from './contractDocx'
import './shield.css'

export function ContractModal({ open, onClose, data, readOnly = false }) {
  const contractNo = data?.contractNo || `SS-${String(data?.id || 'DRAFT').slice(0, 8).toUpperCase()}`
  const [signature, setSignature] = useState(() => loadContractSignature(contractNo))
  const [signing, setSigning] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [ncaError, setNcaError] = useState('')

  useEffect(() => {
    setSignature(loadContractSignature(contractNo))
    setNcaError('')
  }, [contractNo, open])

  if (!open || !data) return null
  const today = new Date()
  const dateStr = `${String(today.getDate()).padStart(2, '0')}.${String(today.getMonth() + 1).padStart(2, '0')}.${today.getFullYear()}`
  const formattedTotal = formatPrice(data.total || 0)
  const text = buildContractText({
    contractNo,
    dateStr,
    tenant: data.tenant || {},
    owner: data.owner || {},
    listing: data.listing || {},
    start: data.start,
    end: data.end,
    months: data.months,
    total: formattedTotal,
  })

  const signDemo = async () => {
    setSigning(true)
    setNcaError('')
    try {
      const hash = await sha256Hex(text)
      const sig = saveContractSignature(contractNo, {
        mode: 'demo-sha256',
        hash,
        signer: data.tenant?.fio || 'Арендатор',
        iin: data.tenant?.iin || 'не указан',
        signedAt: new Date().toISOString(),
      })
      setSignature(sig)
    } finally {
      setSigning(false)
    }
  }

  const signNca = async () => {
    setSigning(true)
    setNcaError('')
    try {
      const res = await signWithNCALayer(text)
      const sig = saveContractSignature(contractNo, {
        ...res,
        signer: data.tenant?.fio || 'Арендатор',
        iin: data.tenant?.iin || 'не указан',
      })
      setSignature(sig)
    } catch (err) {
      if (err?.message === 'NCALAYER_UNAVAILABLE') {
        setNcaError('Браузер не смог подключиться к wss://127.0.0.1:13579/. Если NCALayer запущен — откройте https://127.0.0.1:13579/ в новой вкладке и подтвердите сертификат (или доверьте корневой сертификат НУЦ РК в macOS). Также можно подписать демо-ЭЦП (SHA-256).')
      } else if (err?.message === 'NCALAYER_ERROR') {
        setNcaError('Ошибка соединения с NCALayer. Проверьте, что программа активна, или используйте демо-ЭЦП (SHA-256).')
      } else {
        setNcaError(err?.message || 'Не удалось подписать через NCALayer')
      }
    } finally {
      setSigning(false)
    }
  }

  const downloadDocx = async () => {
    setDownloading(true)
    try {
      await downloadContractDocx({
        contractNo,
        dateStr,
        tenant: data.tenant || {},
        owner: data.owner || {},
        listing: data.listing || {},
        start: data.start,
        end: data.end,
        months: data.months,
        total: formattedTotal,
        signature: readOnly ? null : signature,
      })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} className="shield-modal">
      <div className="shield-modal__head">
        <div>
          <h2><FileText size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} /> {readOnly ? 'Образец договора хранения' : 'Договор хранения (.docx)'}</h2>
          <p>{readOnly ? 'Предпросмотр условий · ' : ''}№ {contractNo} · Глава 39 ГК РК</p>
        </div>
        <button type="button" className="shield-modal__close" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      </div>
      <div className="shield-modal__body">
        <pre className="contract-doc">{text}</pre>

        {!readOnly && (signature ? (
          <div className="eds-stamp">
            <CheckCircle2 size={20} color="#16865a" style={{ flex: 'none', marginTop: 2 }} />
            <div style={{ minWidth: 0 }}>
              <strong>{signature.mode === 'ncalayer' ? 'Подписано ЭЦП (NCALayer · НУЦ РК)' : 'Подписано ЭЦП (демо · SHA-256)'}</strong>
              <small>{signature.signer} · {new Date(signature.signedAt).toLocaleString('ru-RU')}</small>
              <code>SHA-256: {signature.hash.slice(0, 32)}…</code>
            </div>
          </div>
        ) : ncaError ? (
          <div className="eds-note">
            <span>{ncaError}</span>
            <button type="button" className="btn btn--primary btn--xs" disabled={signing} onClick={signDemo}>
              <PenTool size={13} /> Демо-ЭЦП (SHA-256)
            </button>
          </div>
        ) : null)}
      </div>
      <div className="shield-modal__foot">
        {!readOnly && !signature && (
          <button type="button" className="btn btn--outline btn--sm" disabled={signing} onClick={signNca}>
            {signing ? <Loader2 size={15} className="spin" /> : <PenTool size={15} />} Подписать ЭЦП (NCALayer)
          </button>
        )}
        <button type="button" className="btn btn--primary btn--sm" disabled={downloading} onClick={downloadDocx}>
          {downloading ? <Loader2 size={15} className="spin" /> : <Download size={16} />} Скачать Word (.docx)
        </button>
      </div>
    </Modal>
  )
}

export function RulesModal({ open, onClose }) {
  if (!open) return null
  return (
    <Modal open={open} onClose={onClose} className="shield-modal">
      <div className="shield-modal__head">
        <div>
          <h2><ShieldCheck size={19} style={{ verticalAlign: '-3px', marginRight: 6, color: '#16865a' }} /> Защита вещей Storage Shield</h2>
          <p>Работает автоматически — без пломб, курьеров и бумажных актов</p>
        </div>
        <button type="button" className="shield-modal__close" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
      </div>
      <div className="shield-modal__body">
        <div className="shield-points">
          <div className="shield-point">
            <span className="shield-point__icon"><UserCheck size={18} /></span>
            <div>
              <strong>1. Проверенный владелец</strong>
              <p>Владелец подтверждает телефон по SMS, ИИН и именной счёт IBAN для выплат. Все объекты проходят модерацию перед публикацией.</p>
            </div>
          </div>
          <div className="shield-point">
            <span className="shield-point__icon"><Lock size={18} /></span>
            <div>
              <strong>2. Деньги в эскроу-холде</strong>
              <p>Оплата удерживается платформой и переводится владельцу только после даты заезда. При споре или жалобе выплата замораживается.</p>
            </div>
          </div>
          <div className="shield-point">
            <span className="shield-point__icon shield-point__icon--green"><Camera size={18} /></span>
            <div>
              <strong>3. Фото-акт в 1 клик при заезде</strong>
              <p>В день заезда вы делаете 1–4 фото вещей прямо в приложении и пишете короткую опись (например, «4 зимние шины и 2 коробки»). Это фиксирует дату и состояние.</p>
            </div>
          </div>
          <div className="shield-point">
            <span className="shield-point__icon shield-point__icon--green"><ShieldCheck size={18} /></span>
            <div>
              <strong>4. Гарантия до 500 000 ₸</strong>
              <p>Покрытие уже включено в аренду (для арендатора 0 ₸). При утрате или подтверждённой порче по фото-акту ущерб компенсируется до 500 000 ₸. Нельзя хранить наличные, ювелирные изделия и опасные/запрещённые вещества.</p>
            </div>
          </div>
        </div>
      </div>
      <div className="shield-modal__foot">
        <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>Закрыть</button>
      </div>
    </Modal>
  )
}

function photoSrc(p) {
  return typeof p === 'string' ? p : p?.url
}

function formatStamp(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function HandoverModal({ open, onClose, rentalId, listingTitle, initialData, onSaved }) {
  const fileRef = useRef(null)
  const cameraFallbackRef = useRef(null)
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const [items, setItems] = useState(initialData?.items || '')
  const [note, setNote] = useState(initialData?.note || '')
  const [photos, setPhotos] = useState(initialData?.photos || [])
  const [confirmed, setConfirmed] = useState(Boolean(initialData?.confirmedAt))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [camOpen, setCamOpen] = useState(false)
  const [geoTag, setGeoTag] = useState(null)

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setCamOpen(false)
  }

  useEffect(() => {
    if (!open) stopCamera()
    return () => stopCamera()
  }, [open])

  if (!open) return null

  const fetchGeoOnce = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => setGeoTag(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`),
      () => {},
      { timeout: 4000 },
    )
  }

  const openLiveCamera = async () => {
    setError('')
    fetchGeoOnce()
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraFallbackRef.current?.click()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      streamRef.current = stream
      setCamOpen(true)
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => {})
        }
      })
    } catch {
      cameraFallbackRef.current?.click()
    }
  }

  const captureSnapshot = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const maxSize = 720
    const scale = Math.min(1, maxSize / Math.max(video.videoWidth, video.videoHeight))
    const w = Math.max(1, Math.round(video.videoWidth * scale))
    const h = Math.max(1, Math.round(video.videoHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, w, h)

    // Subtle live timestamp watermark for anti-fraud proof
    const stamp = `LIVE · ${formatStamp()}${geoTag ? ` · ${geoTag}` : ''}`
    ctx.fillStyle = 'rgba(11, 18, 32, 0.72)'
    ctx.fillRect(8, h - 28, Math.min(w - 16, stamp.length * 6.4 + 16), 22)
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 11px sans-serif'
    ctx.fillText(stamp, 15, h - 13)

    const url = canvas.toDataURL('image/jpeg', 0.76)
    setPhotos((prev) => [...prev, { url, source: 'live', takenAt: new Date().toISOString(), geo: geoTag }].slice(0, 4))
    stopCamera()
  }

  const onFiles = async (e, source = 'gallery') => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'))
    e.target.value = ''
    if (!files.length) return
    setBusy(true)
    setError('')
    try {
      const converted = await Promise.all(files.slice(0, 4 - photos.length).map((f) => compressImageToDataUrl(f)))
      const wrapped = converted.map((url) => ({ url, source, takenAt: new Date().toISOString(), geo: geoTag }))
      setPhotos((prev) => [...prev, ...wrapped].slice(0, 4))
    } catch {
      setError('Не удалось обработать одно из фото')
    } finally {
      setBusy(false)
    }
  }

  const submit = (e) => {
    e.preventDefault()
    if (!items.trim()) return setError('Коротко перечислите, какие вещи вы оставляете')
    if (!confirmed) return setError('Подтвердите галочкой, что вещи осмотрены и переданы')
    stopCamera()
    const saved = saveHandover(rentalId, { items, note, photos })
    onSaved?.(saved)
    onClose()
  }

  const handleClose = () => {
    stopCamera()
    onClose()
  }

  return (
    <Modal open={open} onClose={handleClose} className="shield-modal">
      <div className="shield-modal__head">
        <div>
          <h2><Camera size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Фото-акт приёма-передачи</h2>
          <p>{listingTitle} · фиксирует состояние вещей и активирует Storage Shield до 500 000 ₸</p>
        </div>
        <button type="button" className="shield-modal__close" onClick={handleClose} aria-label="Закрыть"><X size={18} /></button>
      </div>
      <form className="shield-modal__body handover-form" onSubmit={submit}>
        <label className="ffield">
          <span className="ffield__label">Какие вещи переданы на хранение? <i>*</i></span>
          <textarea
            rows={2}
            value={items}
            onChange={(e) => { setItems(e.target.value); setError('') }}
            placeholder="Например: 4 зимние шины R17 в чехлах, 2 коробки с книгами, горный велосипед"
          />
        </label>

        <div>
          <span className="ffield__label" style={{ display: 'block', marginBottom: 8 }}>
            Фотофиксация вещей (до 4 снимков — рекомендуем лайв-камеру)
          </span>

          {camOpen ? (
            <div className="live-cam">
              <video ref={videoRef} playsInline muted />
              <div className="live-cam__bar">
                <span className="live-cam__meta">
                  <MapPin size={12} style={{ verticalAlign: '-2px', marginRight: 3 }} />
                  {geoTag ? `GPS: ${geoTag}` : 'Метка времени поставится автоматически'}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn--outline btn--xs" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }} onClick={stopCamera}>Отмена</button>
                  <button type="button" className="btn btn--primary btn--xs" onClick={captureSnapshot}><Camera size={14} /> Снять</button>
                </div>
              </div>
            </div>
          ) : (
            <div className="handover-uploads">
              {photos.map((p, i) => {
                const isLive = typeof p !== 'string' && p.source === 'live'
                return (
                  <div key={i} className="handover-thumb">
                    <img src={photoSrc(p)} alt={`Фото ${i + 1}`} />
                    <span className={`handover-thumb__badge ${isLive ? 'handover-thumb__badge--live' : ''}`}>
                      {isLive ? 'LIVE' : 'Файл'}
                    </span>
                    <button type="button" aria-label="Удалить фото" onClick={() => setPhotos((arr) => arr.filter((_, idx) => idx !== i))}>
                      <X size={12} />
                    </button>
                  </div>
                )
              })}
              {photos.length < 4 && (
                <>
                  <button type="button" className="handover-add handover-add--live" disabled={busy} onClick={openLiveCamera}>
                    <Camera size={18} />
                    <span>Лайв-фото</span>
                  </button>
                  <button type="button" className="handover-add" disabled={busy} onClick={() => fileRef.current?.click()}>
                    <ImageIcon size={18} />
                    <span>{busy ? 'Сжимаем…' : 'Из файла'}</span>
                  </button>
                </>
              )}
              <input ref={cameraFallbackRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFiles(e, 'live')} />
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e, 'gallery')} />
            </div>
          )}
        </div>

        <label className="ffield">
          <span className="ffield__label">Комментарий о состоянии (если есть)</span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Например: помещение сухое, замок закрыт, царапин нет"
          />
        </label>

        <label className="check">
          <input type="checkbox" checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); setError('') }} />
          <span className="box">{confirmed && <Check size={12} strokeWidth={3} />}</span>
          Вещи размещены и сфотографированы, условия помещения соответствуют объявлению
        </label>

        {error && <p className="ffield__error" style={{ margin: 0 }}>{error}</p>}

        <div className="shield-modal__foot" style={{ paddingBottom: 0 }}>
          <button type="button" className="btn btn--outline btn--sm" onClick={handleClose}>Отмена</button>
          <button type="submit" className="btn btn--primary btn--sm"><ShieldCheck size={16} /> Зафиксировать акт</button>
        </div>
      </form>
    </Modal>
  )
}
