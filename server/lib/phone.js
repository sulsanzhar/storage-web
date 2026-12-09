export function normalizePhone(raw) {
  if (!raw) return ''
  let d = String(raw).replace(/\D/g, '')
  if (d.length === 10) d = `7${d}`
  if (d.length === 11 && d.startsWith('8')) d = `7${d.slice(1)}`
  if (d.length !== 11 || !d.startsWith('7')) return ''
  return `+${d}`
}

export function formatPhoneDisplay(e164) {
  const norm = normalizePhone(e164)
  if (!norm) return String(e164 || '')
  const d = norm.slice(2)
  return `+7 (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6, 8)}-${d.slice(8, 10)}`
}

export function maskPhone(e164) {
  const norm = normalizePhone(e164)
  if (!norm) return ''
  const d = norm.slice(2)
  return `+7 ${d.slice(0, 3)} ••• ${d.slice(6, 8)} ${d.slice(8, 10)}`
}
