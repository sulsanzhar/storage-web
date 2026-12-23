const HANDOVER_KEY = 'storage-spaces-handover-acts-v1'

export function loadAllHandovers() {
  try {
    const raw = localStorage.getItem(HANDOVER_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

export function getHandover(rentalId) {
  if (!rentalId) return null
  return loadAllHandovers()[String(rentalId)] || null
}

export function saveHandover(rentalId, data) {
  const all = loadAllHandovers()
  const record = {
    rentalId: String(rentalId),
    items: (data.items || '').trim(),
    note: (data.note || '').trim(),
    photos: Array.isArray(data.photos) ? data.photos.slice(0, 4) : [],
    confirmedAt: new Date().toISOString(),
    shieldLimit: 500000,
    actNumber: `ACT-${String(rentalId).slice(0, 6).toUpperCase()}-${String(Date.now()).slice(-4)}`,
  }
  all[String(rentalId)] = record
  try {
    localStorage.setItem(HANDOVER_KEY, JSON.stringify(all))
  } catch {
    // Fallback without photos if localStorage quota is tight
    const slim = { ...record, photos: [] }
    all[String(rentalId)] = slim
    try {
      localStorage.setItem(HANDOVER_KEY, JSON.stringify(all))
    } catch {
    }
    return slim
  }
  return record
}

export function compressImageToDataUrl(file, maxSize = 720, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Не удалось обработать фото'))
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

export function buildContractText({ contractNo, dateStr, tenant, owner, listing, start, end, months, total }) {
  return [
    'ЭЛЕКТРОННЫЙ ДОГОВОР ХРАНЕНИЯ ИМУЩЕСТВА',
    `№ ${contractNo} от ${dateStr} г.`,
    '(в соответствии с Главой 39 Гражданского кодекса Республики Казахстан, ст. 768–783)',
    '',
    '1. СТОРОНЫ ДОГОВОРА',
    `Поклажедатель (Арендатор): ${tenant.fio || '—'}`,
    `ИИН: ${tenant.iin || 'не указан'}`,
    `Телефон: ${tenant.phone || '—'}`,
    '',
    `Хранитель (Владелец помещения): ${owner.name || 'Владелец'}`,
    'Статус верификации: подтверждён по номеру телефона и привязанному именному счёту (IBAN).',
    '',
    '2. ПРЕДМЕТ ДОГОВОРА И ПОМЕЩЕНИЕ',
    `Объект хранения: ${listing.title || 'Помещение'}`,
    `Адрес: ${listing.address || 'г. Алматы'}`,
    `Период хранения: с ${start} по ${end} (${months} мес.)`,
    `Сумма оплаты: ${total} ₸ (комиссия платформы для арендатора: 0 ₸)`,
    '',
    '3. БЕЗОПАСНАЯ СДЕЛКА И ЭСКРОУ-ХОЛД',
    '• Оплата удерживается платформой Storage Spaces на защищённом счёте.',
    '• Выплата владельцу производится ТОЛЬКО после даты заезда и подтверждения приёма вещей.',
    '• При открытии спора выплата автоматически замораживается до завершения проверки.',
    '',
    '4. ФОТО-АКТ ПРИЁМА-ПЕРЕДАЧИ (БЕЗ БУМАЖНОЙ ВОЛОКИТЫ)',
    '• В день заезда арендатор фиксирует 1–4 фото размещённых вещей и краткую опись в приложении.',
    '• Зафиксированный акт с датой и временем является основанием для защиты вещей.',
    '',
    '5. ГАРАНТИЯ ЗАЩИТЫ STORAGE SHIELD (ДО 500 000 ₸)',
    '• Включена в каждую подтверждённую аренду без дополнительной платы.',
    '• Покрывает утрату или подтверждённое повреждение вещей в пределах 500 000 ₸ по фото-акту.',
    '• Запрещено хранить: наличные деньги, ювелирные изделия, документы в единственном экземпляре,',
    '  опасные, легковоспламеняющиеся, скоропортящиеся и запрещённые законом РК вещества.',
    '',
    '6. ОТВЕТСТВЕННОСТЬ И РАЗРЕШЕНИЕ СПОРОВ',
    '• Хранитель обязуется обеспечить сохранность переданного имущества и не использовать его.',
    '• Споры рассматриваются службой поддержки Storage Spaces на основании договора и фото-акта.',
    '',
    'Подписано простой электронной подписью (SMS-код и подтверждение в интерфейсе Storage Spaces).',
  ].join('\n')
}
