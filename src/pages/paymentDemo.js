
export const QR_SECONDS = 300
export const OTP_ATTEMPTS = 3
export const OTP_RESEND_SECONDS = 30

export const TEST_CARDS = [
  { number: '4000 0000 0000 9995', outcome: 'insufficient', label: 'Недостаточно средств' },
  { number: '4000 0000 0000 0002', outcome: 'declined', label: 'Карта отклонена банком' },
]

export const FAILURES = {
  declined: {
    title: 'Карта отклонена банком',
    text: 'Банк-эмитент отказал в операции. Проверьте, что карта активна и открыта для оплаты в интернете, или выберите другой способ.',
  },
  insufficient: {
    title: 'Недостаточно средств',
    text: 'На карте не хватает денег для оплаты. Пополните баланс и попробуйте ещё раз или выберите другой способ.',
  },
  otp: {
    title: 'Платёж не подтверждён',
    text: 'Код из SMS введён неверно несколько раз подряд — банк отменил операцию. Попробуйте оплатить ещё раз.',
  },
}

export const QR_BANKS = {
  kaspi: { title: 'Kaspi QR', app: 'Kaspi.kz', logo: 'K', scan: 'Откройте приложение Kaspi.kz → «Kaspi QR» и наведите камеру на код' },
  halyk: { title: 'Halyk QR', app: 'Homebank', logo: 'H', scan: 'Откройте Homebank → «Оплата по QR» и наведите камеру на код' },
}

export function cardOutcome(cardDigits) {
  return TEST_CARDS.find((c) => c.number.replace(/\s/g, '') === cardDigits)?.outcome || 'success'
}

export function secureBrand(brandName) {
  if (brandName === 'Kaspi Gold') return { title: 'Kaspi Bank', logo: 'K' }
  if (brandName === 'Mastercard') return { title: 'Mastercard ID Check', logo: 'M' }
  return { title: 'Visa Secure', logo: 'V' }
}

export function newOrderId() {
  return 100000 + Math.floor(Math.random() * 900000)
}

export function newOtp() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export function maskPhone(phone) {
  const d = phone.replace(/\D/g, '')
  return d.length >= 4 ? `+7 ••• ••• ${d.slice(-4, -2)} ${d.slice(-2)}` : phone
}

export function qrPath(seed, size = 29) {
  let s = seed | 0
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const inFinder = (x, y) => [[0, 0], [size - 7, 0], [0, size - 7]].some(([fx, fy]) => x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7)
  const inLogo = (x, y) => Math.abs(x - (size - 1) / 2) <= 3 && Math.abs(y - (size - 1) / 2) <= 3
  let d = ''
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y) || inLogo(x, y)) continue
      if (rand() < 0.5) d += `M${x} ${y}h1v1h-1z`
    }
  }
  for (const [fx, fy] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    d += `M${fx} ${fy}h7v7h-7zM${fx + 1} ${fy + 1}v5h5v-5zM${fx + 2} ${fy + 2}h3v3h-3z`
  }
  return d
}
