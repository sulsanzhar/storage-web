import place1 from '../assets/place-1.jpg'
import place2 from '../assets/place-2.jpg'
import place3 from '../assets/place-3.jpg'
import place4 from '../assets/place-4.jpg'
import place5 from '../assets/place-5.jpg'
import place6 from '../assets/place-6.jpg'

export const DEMO_QUERY = 'Диван, 2 шкафа, 10 коробок, стиральная машина и велосипед'

export const APP_NAV = [
  { label: 'Главная', to: '/', end: true },
  { label: 'Найти хранилище', to: '/search' },
  { label: 'Сдать в аренду', to: '/create' },
  { label: 'Мои аренды', to: '/profile' },
]

export const SEARCH_OPTIONS = {
  type: ['Гараж', 'Кладовая', 'Бокс', 'Контейнер', 'Подвал', 'Склад'],
  place: ['Алматы, Медеуский', 'Алматы, Бостандыкский', 'Алматы, Алмалинский', 'Алматы, Ауэзовский', 'Астана, Есильский', 'Шымкент, Аль-Фарабийский'],
  area: ['до 3 м²', 'от 3 до 6 м²', 'от 6 до 10 м²', 'от 10 до 20 м²', 'от 20 м²'],
  term: ['1 месяц', '3 месяца', '6 месяцев', '1 год'],
}

export const AGENT_LOCATIONS = [
  'Алматы, Медеуский район',
  'Алматы, Бостандыкский район',
  'Алматы, Алмалинский район',
  'Алматы, Ауэзовский район',
  'Астана, Есильский район',
  'Шымкент, Аль-Фарабийский район',
]

export const RADII = [
  { id: 1, label: '1 км', km: 1, scale: 2 },
  { id: 3, label: '3 км', km: 3, scale: 3 },
  { id: 5, label: '5 км', km: 5, scale: 5 },
  { id: 10, label: '10 км', km: 10, scale: 10 },
  { id: 'city', label: 'Весь город', km: Infinity, scale: 12 },
]

export const SAMPLE_PHOTOS = [place1, place3, place4]

export const NEARBY = [
  { id: 1, listingId: 2, img: place2, title: 'Бокс 7 м²', type: 'Мини-склад', address: 'ул. Кабанбай батыра 76, Медеуский', km: 1.2, match: 98, price: 32000, area: 7, tags: ['24/7', 'Охрана'], angle: 223 },
  { id: 2, listingId: 5, img: place6, title: 'Кладовая 8 м²', type: 'Кладовая / Подвал', address: 'ул. Жибек Жолы 115', km: 1.8, match: 95, price: 28000, area: 8, tags: ['Сухо'], angle: 21 },
  { id: 3, listingId: 3, img: place5, title: 'Гараж 12 м²', type: 'Гараж', address: 'пр. Достык 132', km: 2.4, match: 88, price: 45000, area: 12, tags: ['24/7', 'Видео'], angle: 100 },
  { id: 4, listingId: 6, img: place1, title: 'Контейнер 7 м²', type: 'Контейнер', address: 'ул. Сейфуллина 498', km: 2.9, match: 90, price: 25000, area: 7, tags: ['Охрана'], angle: 336 },
  { id: 5, listingId: 4, img: place3, title: 'Бокс 6 м²', type: 'Мини-склад', address: 'ул. Абая 150', km: 3.6, match: 92, price: 27000, area: 6, tags: ['24/7'], angle: 160 },
  { id: 6, listingId: 5, img: place4, title: 'Подвал 9 м²', type: 'Подвал', address: 'ул. Толе би 59', km: 4.4, match: 84, price: 21000, area: 9, tags: ['Сухо'], angle: 290 },
  { id: 7, listingId: 8, img: place5, title: 'Гараж 15 м²', type: 'Гараж', address: 'ул. Розыбакиева 247', km: 6.2, match: 80, price: 48000, area: 15, tags: ['Видео'], angle: 60 },
  { id: 8, listingId: 5, img: place6, title: 'Кладовая 6 м²', type: 'Кладовая', address: 'мкр. Самал-2, 58', km: 8.5, match: 86, price: 24000, area: 6, tags: ['Охрана'], angle: 250 },
]

export const NOTIFICATIONS = [
  {
    id: 1, kind: 'rent', tone: 'amber', unread: true,
    title: 'Срок аренды гаража на Достык истекает через 3 дня. Нажмите, чтобы продлить.',
    meta: 'Гараж 18 м² · пр. Достык 132 · до 04.10.2026',
    time: '10 минут назад',
    actions: [
      { id: 'extend', label: 'Продлить аренду', primary: true, done: 'Аренда продлена до 04.01.2027' },
      { id: 'details', label: 'Подробнее' },
    ],
  },
  {
    id: 2, kind: 'pay', tone: 'green', unread: true,
    title: 'Оплата за март успешно проведена',
    meta: '45 000 ₸ · Kaspi Gold •• 4417 · Квитанция №00231',
    time: '2 часа назад',
  },
  {
    id: 3, kind: 'request', tone: 'blue', unread: true,
    title: 'Новый запрос на бронирование от пользователя Алишер',
    meta: 'Бокс 6 м² · ул. Абая 150 · с 10.10 на 3 месяца',
    time: 'Вчера, 18:40',
    actions: [
      { id: 'accept', label: 'Принять', primary: true, done: 'Запрос принят — Алишер получит уведомление' },
      { id: 'decline', label: 'Отклонить', done: 'Запрос отклонён' },
    ],
  },
  {
    id: 4, kind: 'rent', tone: 'gray', unread: false,
    title: 'Срок аренды бокса на Сейфуллина истекает через 12 дней',
    meta: 'Кладовая 8 м² · ул. Сейфуллина 498',
    time: '2 дня назад',
  },
]

export const NOTIFICATION_TABS = [
  { id: 'all', label: 'Все' },
  { id: 'rent', label: 'Аренда' },
  { id: 'pay', label: 'Оплаты' },
  { id: 'request', label: 'Заявки' },
]
