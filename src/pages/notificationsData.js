export const INITIAL_NOTIFICATIONS = [
  {
    id: 'n1', kind: 'request', cat: 'listings', day: 'today', time: '09:40', unread: true,
    title: 'Новая заявка на «Бокс 6 м² на Абая»',
    text: 'Алишер Б. · с 10.10 на 3 месяца · ответьте в течение 24 ч',
    action: { label: 'Смотреть заявки', to: '/profile?tab=listings', primary: true },
  },
  {
    id: 'n2', kind: 'message', cat: 'messages', day: 'today', time: '10:12', unread: true,
    title: 'Новое сообщение от Ерлан А.',
    text: '«Въезд со стороны Жолдасбекова, шлагбаум откроется по номеру…»',
    action: { label: 'Открыть чат', to: '/messages?chat=c1' },
  },
  {
    id: 'n3', kind: 'published', cat: 'listings', day: 'today', time: '08:15', unread: false,
    title: 'Объявление «Тёплый гараж у Достык Плаза» опубликовано',
    text: 'Модерация заняла 38 минут — объявление уже в поиске',
  },
  {
    id: 'n4', kind: 'rent', cat: 'rentals', day: 'yesterday', time: '18:00', unread: false,
    title: 'Аренда гаража заканчивается через 3 дня',
    text: 'Гараж 18 м² у Достык Плаза · до 15.11.2026',
    action: { label: 'Продлить аренду', to: '/checkout/1?start=2026-11-15&months=1' },
  },
  {
    id: 'n5', kind: 'rejected', cat: 'listings', day: 'yesterday', time: '16:40', unread: false,
    title: 'Объявление «Свободная комната» отклонено',
    text: 'Причины: некачественные фото, неточный адрес',
    action: { label: 'Исправить', to: '/create?edit=m4' },
  },
  {
    id: 'n6', kind: 'review', cat: 'rentals', day: 'earlier', time: '01.10', unread: false,
    title: 'Оцените аренду «Бокс 5 м² у метро Абай»',
    text: 'Аренда завершена 01.10.2026 — отзыв поможет другим',
    action: { label: 'Оценить аренду', to: '/profile?tab=rentals&review=B-09917' },
  },
]

export const NOTIF_TABS = [
  { id: 'all', label: 'Все' },
  { id: 'unread', label: 'Непрочитанные' },
  { id: 'rentals', label: 'Аренды' },
  { id: 'listings', label: 'Объявления' },
  { id: 'messages', label: 'Сообщения' },
]

export const DAY_LABELS = { today: 'Сегодня', yesterday: 'Вчера', earlier: 'Ранее' }

export function filterNotifs(list, tab) {
  if (tab === 'all') return list
  if (tab === 'unread') return list.filter((n) => n.unread)
  return list.filter((n) => n.cat === tab)
}
