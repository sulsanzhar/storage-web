import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'

const SIGNATURES_KEY = 'storage-spaces-contract-signatures-v1'

export function loadContractSignature(contractNo) {
  if (!contractNo) return null
  try {
    const raw = localStorage.getItem(SIGNATURES_KEY)
    const all = raw ? JSON.parse(raw) : {}
    return all[contractNo] || null
  } catch {
    return null
  }
}

export function saveContractSignature(contractNo, sig) {
  try {
    const raw = localStorage.getItem(SIGNATURES_KEY)
    const all = raw ? JSON.parse(raw) : {}
    all[contractNo] = sig
    localStorage.setItem(SIGNATURES_KEY, JSON.stringify(all))
  } catch {}
  return sig
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text)
  const buf = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

/**
 * Attempts real signing through Kazakhstan NUC RK NCALayer WebSocket daemon.
 * Resolves { mode: 'ncalayer', signature, signedAt, hash } on success.
 * Rejects with Error('NCALAYER_UNAVAILABLE') if NCALayer is not running locally.
 */
export async function signWithNCALayer(contractText) {
  const hash = await sha256Hex(contractText)
  return new Promise((resolve, reject) => {
    let settled = false
    let opened = false
    let sent = false
    let ws

    const fail = (err) => {
      if (settled) return
      settled = true
      clearTimeout(connectTimer)
      try { ws?.close() } catch {}
      reject(err)
    }

    const sendSignRequest = () => {
      if (sent || settled || ws?.readyState !== WebSocket.OPEN) return
      sent = true
      const payload = {
        module: 'kz.gov.pki.knca.basics',
        method: 'sign',
        args: {
          allowedStorages: ['PKCS12'],
          format: 'cms',
          data: toBase64Utf8(contractText),
          signingParams: { decode: true, encapsulate: true, digested: false, tsaProfile: null },
          signerParams: { extKeyUsageOids: ['1.3.6.1.5.5.7.3.4'] },
          locale: 'ru',
        },
      }
      ws.send(JSON.stringify(payload))
    }

    // Timeout ONLY covers the initial connection handshake, not user input in NCALayer popup
    const connectTimer = setTimeout(() => {
      if (!opened) fail(new Error('NCALAYER_UNAVAILABLE'))
    }, 4000)

    try {
      ws = new WebSocket('wss://127.0.0.1:13579/')
    } catch {
      fail(new Error('NCALAYER_UNAVAILABLE'))
      return
    }

    ws.onerror = () => {
      fail(new Error(opened ? 'NCALAYER_ERROR' : 'NCALAYER_UNAVAILABLE'))
    }

    ws.onclose = () => {
      if (!settled) {
        fail(new Error(opened ? 'Подписание отменено или соединение с NCALayer закрыто.' : 'NCALAYER_UNAVAILABLE'))
      }
    }

    ws.onopen = () => {
      opened = true
      clearTimeout(connectTimer)
      // NCALayer sends {"result":{"version":"1.4"}} right after open; fallback if delayed
      setTimeout(sendSignRequest, 500)
    }

    ws.onmessage = (event) => {
      if (settled) return
      try {
        const res = JSON.parse(event.data)
        if (res.result?.version) {
          sendSignRequest()
          return
        }
        settled = true
        clearTimeout(connectTimer)
        ws.close()
        const rawResult = res.body?.result
        const sigStr = Array.isArray(rawResult) ? rawResult[0] : rawResult
        if (res.status && sigStr) {
          resolve({
            mode: 'ncalayer',
            signature: String(sigStr).slice(0, 120),
            signedAt: new Date().toISOString(),
            hash,
          })
        } else {
          reject(new Error(res.message || 'Подписание отменено в NCALayer'))
        }
      } catch {
        fail(new Error('Некорректный ответ от NCALayer'))
      }
    }
  })
}

const BORDER_COLOR = 'D1D5DB'
const cellBorders = {
  top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
}

function kvRow(label, value) {
  return new TableRow({
    children: [
      new TableCell({
        width: { size: 36, type: WidthType.PERCENTAGE },
        borders: cellBorders,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F3F4F6' },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        children: [
          new Paragraph({
            children: [new TextRun({ text: label, bold: true, size: 20, font: 'Calibri', color: '111827' })],
          }),
        ],
      }),
      new TableCell({
        width: { size: 64, type: WidthType.PERCENTAGE },
        borders: cellBorders,
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        children: [
          new Paragraph({
            children: [new TextRun({ text: String(value ?? '—'), size: 20, font: 'Calibri', color: '1F2937' })],
          }),
        ],
      }),
    ],
  })
}

function sectionHeading(text) {
  return new Paragraph({
    spacing: { before: 220, after: 80 },
    children: [new TextRun({ text, bold: true, size: 22, font: 'Calibri', color: '1B5CF2' })],
  })
}

function bullet(text) {
  return new Paragraph({
    spacing: { after: 60 },
    indent: { left: 260 },
    children: [new TextRun({ text: `• ${text}`, size: 20, font: 'Calibri', color: '1F2937' })],
  })
}

export async function downloadContractDocx({
  contractNo,
  dateStr,
  tenant,
  owner,
  listing,
  start,
  end,
  months,
  total,
  signature,
}) {
  const sigChildren = signature
    ? [
        new Paragraph({
          spacing: { before: 40, after: 40 },
          children: [
            new TextRun({
              text:
                signature.mode === 'ncalayer'
                  ? 'ПОДПИСАНО ЭЦП (NCALayer · НУЦ РК)'
                  : 'ПОДПИСАНО ЭЦП (ДЕМО-РЕЖИМ · SHA-256)',
              bold: true,
              size: 20,
              font: 'Calibri',
              color: '115E3D',
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 30 },
          children: [
            new TextRun({
              text: `Подписант: ${signature.signer || tenant.fio || '—'} · ИИН: ${signature.iin || tenant.iin || '—'}`,
              size: 18,
              font: 'Calibri',
              color: '1F2937',
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 30 },
          children: [
            new TextRun({
              text: `Дата и время: ${new Date(signature.signedAt).toLocaleString('ru-RU')}`,
              size: 18,
              font: 'Calibri',
              color: '1F2937',
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 20 },
          children: [
            new TextRun({
              text: `SHA-256: ${signature.hash}`,
              size: 15,
              font: 'Courier New',
              color: '4B5563',
            }),
          ],
        }),
      ]
    : [
        new Paragraph({
          spacing: { before: 40, after: 40 },
          children: [
            new TextRun({
              text: 'Статус: не подписано ЭЦП (доступно подписание через NCALayer / SHA-256).',
              italics: true,
              size: 18,
              font: 'Calibri',
              color: '6B7280',
            }),
          ],
        }),
      ]

  const doc = new Document({
    sections: [
      {
        properties: {
          page: { margin: { top: 850, bottom: 850, left: 900, right: 900 } },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: 'ЭЛЕКТРОННЫЙ ДОГОВОР ХРАНЕНИЯ ИМУЩЕСТВА',
                bold: true,
                size: 28,
                font: 'Calibri',
                color: '0B1220',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 220 },
            children: [
              new TextRun({
                text: `№ ${contractNo} от ${dateStr} г. · Глава 39 ГК РК (ст. 768–783)`,
                size: 20,
                font: 'Calibri',
                color: '4B5563',
              }),
            ],
          }),

          sectionHeading('1. Стороны договора и объект хранения'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              kvRow('Поклажедатель (Арендатор)', tenant.fio || '—'),
              kvRow('ИИН арендатора', tenant.iin || 'не указан'),
              kvRow('Телефон арендатора', tenant.phone || '—'),
              kvRow('Хранитель (Владелец)', owner.name || 'Владелец'),
              kvRow('Объект хранения', listing.title || 'Помещение'),
              kvRow('Адрес', listing.address || 'г. Алматы'),
              kvRow('Период хранения', `${start} – ${end} (${months} мес.)`),
              kvRow('Сумма оплаты', `${total} ₸ (сбор для арендатора: 0 ₸)`),
            ],
          }),

          sectionHeading('2. Безопасная сделка и эскроу-холд'),
          bullet('Оплата удерживается платформой Storage Spaces до даты заезда.'),
          bullet('Выплата владельцу производится после подтверждения приёма вещей на именной IBAN.'),
          bullet('При споре или жалобе выплата автоматически замораживается до завершения проверки.'),

          sectionHeading('3. Фото-акт и защита Storage Shield (до 500 000 ₸)'),
          bullet('В день заезда арендатор фиксирует 1–4 лайв-фото вещей и краткую опись в приложении.'),
          bullet('Гарантия до 500 000 ₸ включена в аренду без доплат и действует по фото-акту.'),
          bullet('Запрещено хранить наличные, ювелирные изделия, уникальные документы и опасные вещества.'),

          sectionHeading('4. Ответственность сторон'),
          bullet('Хранитель обязуется обеспечить сохранность имущества и не использовать его.'),
          bullet('В случае утраты или повреждения по фото-акту применяется Глава 39 ГК РК.'),

          sectionHeading('5. Электронная подпись (ЭЦП)'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 6, color: signature ? '16865A' : 'D1D5DB' },
                      bottom: { style: BorderStyle.SINGLE, size: 6, color: signature ? '16865A' : 'D1D5DB' },
                      left: { style: BorderStyle.SINGLE, size: 6, color: signature ? '16865A' : 'D1D5DB' },
                      right: { style: BorderStyle.SINGLE, size: 6, color: signature ? '16865A' : 'D1D5DB' },
                    },
                    shading: { type: ShadingType.CLEAR, color: 'auto', fill: signature ? 'F0FBF5' : 'F9FAFB' },
                    margins: { top: 120, bottom: 120, left: 160, right: 160 },
                    children: sigChildren,
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `dogovor-${contractNo}.docx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
