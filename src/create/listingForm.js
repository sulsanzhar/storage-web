import place1 from '../assets/place-1.jpg'
import place2 from '../assets/place-2.jpg'
import place3 from '../assets/place-3.jpg'
import place4 from '../assets/place-4.jpg'
import place5 from '../assets/place-5.jpg'
import place6 from '../assets/place-6.jpg'
import { formatPrice } from '../app/spaceFit'
import { photoKeyOf } from '../ml/generateRoom'

export const TYPES = [
  { id: 'garage', label: 'Гараж', tag: 'Гараж', icon: 'garage' },
  { id: 'pantry', label: 'Кладовая / Подвал', tag: 'Кладовая', icon: 'basement' },
  { id: 'room', label: 'Свободная комната', tag: 'Комната', icon: 'room' },
  { id: 'box', label: 'Мини-склад / Бокс', tag: 'Мини-склад', icon: 'box' },
  { id: 'container', label: 'Контейнер', tag: 'Контейнер', icon: 'warehouse' },
]

export const DISTRICTS = {
  Алматы: ['Алатауский', 'Алмалинский', 'Ауэзовский', 'Бостандыкский', 'Жетысуский', 'Медеуский', 'Наурызбайский', 'Турксибский'],
  Астана: ['Алматинский', 'Байконур', 'Есильский', 'Нура', 'Сарыаркинский'],
  Шымкент: ['Абайский', 'Аль-Фарабийский', 'Енбекшинский', 'Каратауский', 'Туран'],
}

export const TERMS = ['1 месяц', '3 месяца', '6 месяцев', '1 год']

export const AMENITIES = [
  { id: 'h24', label: 'Круглосуточный доступ 24/7', chip: '24/7', review: '24/7' },
  { id: 'call', label: 'Доступ по звонку', chip: 'По звонку', review: 'доступ по звонку' },
  { id: 'video', label: 'Видеонаблюдение', chip: 'Видео', review: 'видеонаблюдение' },
  { id: 'heat', label: 'Отопление', chip: 'Отопление', review: 'отопление' },
  { id: 'dry', label: 'Сухое помещение', chip: 'Сухо', review: 'сухое помещение' },
]

export const HOURS = ['09:00 – 21:00, ежедневно', '09:00 – 18:00, по будням', 'Круглосуточно', 'Только в выходные', 'По договорённости']

export const CHANNELS = [
  { id: 'call', label: 'Звонок' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'chat', label: 'Чат на платформе' },
]

export const ACCESS = [
  { id: 'meet', title: 'Встречу лично', hint: 'Передам ключ при первом визите', review: 'Встречу лично и передам ключ' },
  { id: 'code', title: 'Ключ / код в ячейке', hint: 'Отправлю код через платформу после оплаты', review: 'Код замка — после оплаты, в чате' },
  { id: 'lock', title: 'Электронный замок', hint: 'Доступ по QR-коду из личного кабинета', review: 'Электронный замок по QR-коду' },
]

export const STEPS = ['Основные данные', 'Контакты', 'Фото и 3D', 'Проверка и публикация']
export const MIN_PHOTOS = 3
export const MAX_PHOTOS = 15
export const MAX_SIZE = 10 * 1024 * 1024

export function emptyForm(user) {
  return {
    type: '', title: '', city: 'Алматы', district: '', address: '', area: '', height: '', price: '', minTerm: '1 месяц', amen: [],
    owner: user?.name || '', phone: user?.phone || '', email: user?.email || '', hours: HOURS[0], channels: ['chat'], access: 'code', hidePhone: true,
    photos: [], model3d: null, confirm: false,
  }
}

const done = (urls) => urls.map((url, i) => ({ id: `p${i}-${url}`, url, name: `photo-${i + 1}.jpg`, status: 'done', progress: 100 }))

export const PRESETS = {
  m1: { type: 'garage', title: 'Тёплый гараж у ТРЦ Достык Плаза', district: 'Медеуский', address: 'пр. Достык 132', area: '18', height: '2.5', price: '45000', amen: ['h24', 'video', 'heat', 'dry'], photos: done([place2, place1, place4, place6, place3]) },
  m3: { type: 'container', title: 'Контейнер 14 м², мкр. Алгабас', district: 'Алатауский', address: 'мкр. Алгабас, 5', area: '14', height: '2.6', price: '38000', amen: ['h24'], photos: [] },
  m4: { type: 'room', title: 'Свободная комната под хранение', district: 'Алмалинский', address: 'ул. Толе би 286', area: '12', height: '2.7', price: '15000', amen: ['dry'], photos: done([place4, place1, place5]) },
  m5: { type: 'pantry', title: 'Кладовая 8 м² на Сейфуллина', district: 'Алмалинский', address: 'ул. Сейфуллина 498', area: '8', height: '2.4', price: '28000', amen: ['video'], photos: done([place6, place3, place5]) },
}

export const typeOf = (id) => TYPES.find((t) => t.id === id)
export const digits = (v) => String(v).replace(/\D/g, '')

export function step1Fields(f) {
  return [f.type, f.title.trim(), f.city, f.district, f.address.trim(), f.area, f.height, f.price, f.minTerm, f.amen.length]
}
export function step2Fields(f) {
  return [f.owner.trim(), digits(f.phone).length >= 11, f.email.trim(), f.hours, f.channels.length, f.access]
}
export const filled = (arr) => arr.filter(Boolean).length

export function validate(step, f) {
  const e = {}
  if (step === 0) {
    if (!f.type) e.type = 'Выберите тип помещения'
    if (f.title.trim().length < 5) e.title = 'Минимум 5 символов'
    if (!f.district) e.district = 'Выберите район'
    if (!f.address.trim()) e.address = 'Укажите адрес'
    if (!(Number(f.area) > 0)) e.area = 'Укажите площадь'
    if (f.height && !(Number(String(f.height).replace(',', '.')) > 0)) e.height = 'Число, например 2.5'
    if (!(Number(digits(f.price)) >= 1000)) e.price = 'От 1 000 ₸'
  }
  if (step === 1) {
    if (f.owner.trim().split(/\s+/).length < 2) e.owner = 'Имя и фамилия'
    if (digits(f.phone).length < 11) e.phone = 'Введите номер полностью'
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Проверьте email'
    if (!f.channels.length) e.channels = 'Выберите хотя бы один способ'
  }
  if (step === 2) {
    const ok = f.photos.filter((p) => p.status === 'done' && p.url).length
    if (f.photos.some((p) => p.status === 'uploading')) e.photos = 'Дождитесь окончания загрузки'
    else if (ok < MIN_PHOTOS) e.photos = `Нужно минимум ${MIN_PHOTOS} фото — загружено ${ok}`
    else if (!f.model3d) e.model3d = 'Сгенерируйте 3D-модель — после этого объявление можно публиковать'
    else if (f.model3d.photoKey !== photoKeyOf(f) || f.model3d.formKey !== `${f.type}|${f.area}|${f.height}`) e.model3d = 'Фото или размеры изменились — обновите 3D-модель'
  }
  if (step === 3 && !f.confirm) e.confirm = 'Подтвердите право сдавать помещение'
  return e
}

export function previewTitle(f) {
  return f.title.trim() || 'Название объекта'
}

export function metaLine(f) {
  return `${typeOf(f.type)?.tag || 'Помещение'} · ${f.area || '—'} м² · ${f.price ? formatPrice(digits(f.price)) : '—'} ₸ / мес · ${f.address || 'адрес не указан'}`
}

export function firstStepWithErrors(f) {
  for (let s = 0; s < 3; s++) if (Object.keys(validate(s, f)).length) return s
  return 3
}
