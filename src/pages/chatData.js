import warehouse from '../assets/hero-bg.jpg'
import place2 from '../assets/place-2.jpg'
import place3 from '../assets/place-3.jpg'
import place4 from '../assets/place-4.jpg'
import place6 from '../assets/place-6.jpg'

export const INITIAL_CHATS = [
  {
    id: 'c1', name: 'Ерлан А.', fullName: 'Ерлан Ахметов', role: 'Владелец', online: true, phone: '+7 701 ••• 56 78', tel: '+77010005678',
    listingId: 1, title: 'Гараж 18 м² у Достык Плаза', address: 'пр. Достык 132', price: '45 000 ₸ / мес', img: place2,
    booking: { label: 'Бронь подтверждена', period: '15.10 – 15.11.2026' }, unread: 2, time: '10:12', tone: 'blue',
    messages: [
      { id: 1, kind: 'date', from: 'system', text: 'Вчера' },
      { id: 2, from: 'me', text: 'Добрый вечер! Поместятся 2 велосипеда и 10 коробок? Хочу арендовать с 15 октября.', time: '18:40', status: 'read' },
      { id: 3, from: 'them', text: 'Добрый вечер! Да, с большим запасом. Высота 2.5 м, велосипеды можно повесить на крючки.', time: '18:52' },
      { id: 4, kind: 'ok', from: 'system', text: 'Владелец одобрил заявку · 18:55' },
      { id: 5, kind: 'pay', from: 'system', text: 'Оплата успешно проведена до 15.11.2026 · 19:03' },
      { id: 6, kind: 'date', from: 'system', text: 'Сегодня' },
      { id: 7, from: 'me', text: 'Доброе утро! Подскажите, как заехать на территорию?', time: '10:05', status: 'read' },
      { id: 8, from: 'them', img: warehouse, text: 'Въезд со стороны ул. Жолдасбекова, шлагбаум откроется по номеру авто. Код замка пришлю в день заезда.', time: '10:12' },
    ],
  },
  {
    id: 'c2', name: 'Мария К.', role: 'Арендатор', online: false, seen: 'была вчера', phone: '+7 777 ••• 12 40', tel: '+77770001240',
    myListing: 'm5', title: 'Кладовая 8 м² на Сейфуллина', address: 'ул. Сейфуллина 498', price: '28 000 ₸ / мес', img: place6,
    booking: { label: 'Сдано до 20.12.2026', period: '20.09 – 20.12.2026' }, unread: 0, time: 'Вчера', tone: 'violet',
    messages: [
      { id: 1, kind: 'date', from: 'system', text: 'Вчера' },
      { id: 2, from: 'me', text: 'Мария, добрый день! В пятницу буду менять замок, ключ передам лично или оставить у консьержа?', time: '16:20', status: 'read' },
      { id: 3, from: 'them', text: 'Спасибо, ключ оставлю у консьержа', time: '17:02' },
    ],
  },
  {
    id: 'c3', name: 'Тимур Ж.', fullName: 'Тимур Жумабаев', role: 'Владелец', online: false, seen: 'был в понедельник', phone: '+7 705 ••• 33 18', tel: '+77050003318',
    listingId: 4, title: 'Бокс 5 м² у метро Абай', address: 'пр. Абая 52', price: '22 000 ₸ / мес', img: place3,
    booking: { label: 'Аренда завершена', period: '01.07 – 01.10.2026', done: true }, unread: 0, time: 'Пн', tone: 'teal',
    messages: [
      { id: 1, kind: 'date', from: 'system', text: 'Понедельник' },
      { id: 2, from: 'them', text: 'Добрый день! Аренда заканчивается 1 октября — будете продлевать?', time: '12:10' },
      { id: 3, from: 'me', text: 'Отлично, тогда до 1 октября', time: '12:31', status: 'read' },
    ],
  },
  {
    id: 'c4', name: 'Алишер Б.', role: 'Арендатор', online: true, phone: '+7 702 ••• 87 01', tel: '+77020008701',
    myListing: 'm2', title: 'Бокс 6 м² на Абая', address: 'ул. Абая 150', price: '32 000 ₸ / мес', img: place6,
    booking: { label: 'Заявка на бронь', period: 'с 10.10 на 3 мес' }, unread: 1, time: '07.10', tone: 'teal',
    messages: [
      { id: 1, kind: 'date', from: 'system', text: '07.10.2026' },
      { id: 2, from: 'them', text: 'Можно посмотреть бокс в субботу?', time: '09:41' },
    ],
  },
  {
    id: 'c5', name: 'Дана О.', role: 'Модератор', online: false, seen: 'была 05.10', phone: null,
    myListing: 'm4', title: 'Свободная комната 12 м²', address: 'ул. Толе би 286', price: '15 000 ₸ / мес', img: place4,
    booking: { label: 'Объявление отклонено', period: 'нужны новые фото' }, unread: 0, time: '05.10', tone: 'orange',
    messages: [
      { id: 1, kind: 'date', from: 'system', text: '05.10.2026' },
      { id: 2, from: 'them', text: 'Здравствуйте! На фото плохо видно помещение — добавьте, пожалуйста, снимки при дневном свете.', time: '14:02' },
      { id: 3, from: 'me', text: 'Фото добавила, проверьте пожалуйста', time: '15:40', status: 'read' },
    ],
  },
  {
    id: 'c6', name: 'Служба поддержки', subtitle: 'Storage Spaces', role: 'Поддержка', online: false, seen: 'отвечаем с 9:00 до 21:00', phone: '+7 700 000 00 00', tel: '+77000000000',
    title: null, unread: 0, time: '01.10', tone: 'indigo', support: true,
    messages: [
      { id: 1, kind: 'date', from: 'system', text: '01.10.2026' },
      { id: 2, from: 'me', text: 'Не приходит SMS с кодом подтверждения', time: '11:02', status: 'read' },
      { id: 3, from: 'them', text: 'Проверили — оператор задерживал SMS, сейчас всё работает. Ваше обращение №4412 закрыто', time: '11:20' },
    ],
  },
]

export const WELCOME_CHAT = {
  id: 'c6', name: 'Служба поддержки', subtitle: 'Storage Spaces', role: 'Поддержка', online: true, phone: '+7 700 000 00 00', tel: '+77000000000',
  title: null, unread: 1, time: 'сейчас', tone: 'indigo', support: true,
  messages: [{ id: 1, from: 'them', text: 'Добро пожаловать в Storage Spaces! Если появятся вопросы по аренде или размещению — пишите сюда.', time: 'сейчас' }],
}

export function autoReply(text, chat) {
  const t = text.toLowerCase()
  if (chat.support) return 'Спасибо за обращение! Специалист ответит в течение 15 минут.'
  if (chat.role === 'Арендатор') return 'Хорошо, спасибо! Договорились.'
  if (/свобод/.test(t)) return 'Здравствуйте! Да, свободно — можно бронировать прямо на сайте.'
  if (/вживую|посмотр/.test(t)) return 'Конечно! Удобно завтра после 18:00 или в субботу днём.'
  if (/въезд|заех|подъезд/.test(t)) return 'Въезд с пр. Достык, шлагбаум открывается по номеру авто — номер пришлите после брони.'
  if (/помест|короб|велосипед/.test(t)) return 'Поместится с запасом: 18 м², потолок 2.5 м.'
  return 'Добрый день! Принял, отвечу подробнее чуть позже.'
}

export function nowTime() {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
