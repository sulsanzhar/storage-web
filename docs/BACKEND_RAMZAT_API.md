# Storage Spaces Backend — Техническая документация (Модуль Рамзата)

Документация описывает общий запуск сервера Storage Spaces, слой аутентификации и прав для всей команды, а также REST API и WebSocket-протокол модуля **«Аккаунты, чаты и уведомления»**.

- **Стек:** Node.js (ESM), Express, PostgreSQL (`pg` + чистые SQL-миграции), WebSocket (`ws`), `bcryptjs`, `multer`.
- **OpenAPI-контракт:** [`docs/openapi-ramzat.yaml`](./openapi-ramzat.yaml) (также доступен на запущенном сервере по `GET /api/openapi.yaml`).
- **Порты по умолчанию:** API + WebSocket — `http://localhost:3001`, Vite frontend — `http://localhost:5173` (с проксированием `/api/*` и `/ws` на `:3001`).

---

## 1. Запуск сервера и базы данных

### Требования
- Node.js 20+
- Docker (OrbStack или Docker Desktop) для локального PostgreSQL 16 (либо внешний `DATABASE_URL`).

### Переменные окружения (`.env`)
Скопируйте `.env.example` в `.env` (по умолчанию все значения подходят для локального Docker Postgres):

| Переменная | По умолчанию | Описание |
|---|---|---|
| `DATABASE_URL` | `postgresql://storage:storage_dev_pass@localhost:5432/storage_spaces` | Строка подключения PostgreSQL |
| `PORT` | `3001` | Порт HTTP + WebSocket API |
| `APP_ORIGIN` | `http://localhost:5173` | Разрешённый CORS origin фронтенда |
| `SESSION_COOKIE_NAME` | `ss_session` | Имя HttpOnly cookie сессии |
| `SESSION_TTL_DAYS` | `30` | Срок жизни сессии в днях |
| `TEST_PROVIDERS_MODE` | `sandbox` | Режим тестовых адаптеров SMS / OAuth / доставки уведомлений |
| `UPLOAD_DIR` | `./uploads` | Локальная директория хранения загруженных файлов |

### Команды запуска
```bash
# 1. Установка зависимостей
npm install

# 2. Поднятие PostgreSQL 16 в Docker
npm run db:up

# 3. Применение SQL-миграций и наполнение тестовыми данными
npm run db:migrate
npm run db:seed

# 4. Запуск автотестов (проверка всех сценариев модуля)
npm run test:api

# 5. Запуск в режиме разработки (API + Vite одновременно)
npm run dev:all

# Отдельный запуск только API:
npm run dev:api     # с hot-reload (node --watch)
npm run start:api   # production-режим
```

### Healthcheck
```bash
curl http://localhost:3001/api/health
```
Ответ `200 OK`:
```json
{
  "ok": true,
  "db": true,
  "service": "storage-spaces-api",
  "module": "ramzat-core"
}
```

---

## 2. Тестовые аккаунты (создаются через `npm run db:seed`)

Пароль для всех тестовых аккаунтов: `password123`.

| Роль | UUID | Имя | Телефон | Системная роль (`role`) |
|---|---|---|---|---|
| Арендатор | `11111111-1111-4111-8111-111111111111` | Данияр Сапаров | `+77012345678` | `user` |
| Владелец 1 | `22222222-2222-4222-8222-222222222222` | Ерлан Ахметов | `+77015555678` | `user` |
| Владелец 2 | `33333333-3333-4333-8333-333333333333` | Тимур Жумабаев | `+77050003318` | `user` |
| Модератор | `44444444-4444-4444-8444-444444444444` | Дана Омарова | `+77001112233` | `moderator` |
| Поддержка | `55555555-5555-4555-8555-555555555555` | Служба поддержки | `+77000000000` | `support` |

---

## 3. Аутентификация, сессии и формат ошибок

### Механизм сессий
- После входа или регистрации сервер устанавливает HttpOnly cookie `ss_session` (`SameSite=Lax`, `Path=/`).
- Также поддерживается заголовок `Authorization: Bearer <token>` для серверных/тестовых клиентов.
- На каждом запросе проверяется запись в таблице `sessions` (`revoked_at IS NULL AND expires_at > NOW()`). Завершённая сессия перестаёт работать мгновенно, а её WebSocket-соединение закрывается с кодом `4003`.

### Единый формат ошибок
Все ошибки API возвращаются в унифицированной структуре:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Человекочитаемое описание ошибки на русском",
    "details": {}
  }
}
```

| HTTP | `error.code` | Когда возникает |
|---|---|---|
| `400` | `INVALID_PHONE`, `INVALID_NAME`, `WEAK_PASSWORD`, `TERMS_REQUIRED`, `INVALID_OTP`, `OTP_EXPIRED`, `EMPTY_MESSAGE`, `INVALID_AVATAR_TYPE` | Ошибка валидации входных данных |
| `401` | `UNAUTHORIZED`, `INVALID_CREDENTIALS` | Нет активной сессии, сессия отозвана или неверный логин/пароль |
| `403` | `FORBIDDEN` | Нет прав на ресурс (чужой чат, приватное вложение, роль модератора) |
| `404` | `NOT_FOUND`, `USER_NOT_FOUND`, `MEDIA_NOT_FOUND`, `SESSION_NOT_FOUND` | Объект не найден |
| `409` | `PHONE_ALREADY_REGISTERED`, `PHONE_TAKEN`, `ACTIVE_RENTALS_EXIST`, `CONFLICT` | Конфликт состояния (дубликат телефона, активные аренды при удалении) |
| `413` | `FILE_TOO_LARGE` | Превышен лимит файла (аватар > 5 МБ, вложение > 20 МБ) |
| `429` | `OTP_COOLDOWN`, `OTP_ATTEMPTS_EXCEEDED` | Слишком частая отправка SMS или исчерпаны 5 попыток ввода кода |
| `502` / `503` | `SOCIAL_AUTH_FAILED`, `SMS_PROVIDER_UNAVAILABLE` | Ошибка внешнего/тестового провайдера |

---

## 4. REST API — Подробный справочник

### 4.1. Аутентификация (`/api/auth/*`)

#### `POST /api/auth/register` — Регистрация по телефону с паролем и согласием
**Request:**
```json
{
  "name": "Алихан Сериков",
  "phone": "+7 (707) 123-45-67",
  "password": "password123",
  "role": "Арендатор",
  "agreeTerms": true
}
```
**Response `201 Created`** (+ `Set-Cookie: ss_session=...`):
```json
{
  "user": {
    "id": "uuid",
    "name": "Алихан Сериков",
    "phone": "+7 (707) 123-45-67",
    "phoneRaw": "+77071234567",
    "phoneVerified": true,
    "email": "",
    "city": "Алматы",
    "role": "Арендатор",
    "systemRole": "user",
    "canRent": true,
    "canList": true,
    "photo": null,
    "rating": 5
  },
  "sessionId": "uuid",
  "providerMeta": { "mode": "sandbox", "sandbox": true }
}
```

#### `POST /api/auth/login` — Вход по телефону и паролю
**Request:**
```json
{
  "phone": "+77012345678",
  "password": "password123"
}
```
**Response `200 OK`:** `{ "user": { ... }, "sessionId": "uuid" }`

#### `POST /api/auth/sms/request` — Запрос SMS-кода
- `purpose`: `"login"` (по умолчанию) или `"password_reset"`.
- `simulateError`: `true` (или номер, оканчивающийся на `0000`) — симулирует ошибку `503 SMS_PROVIDER_UNAVAILABLE`.
- Cooldown повторной отправки: `30` секунд (`429 OTP_COOLDOWN` с `details.retryAfterSec`).

**Request:**
```json
{
  "phone": "+77012345678",
  "purpose": "login",
  "simulateError": false
}
```
**Response `200 OK`:**
```json
{
  "ok": true,
  "phone": "+7 (701) 234-56-78",
  "purpose": "login",
  "retryAfterSec": 30,
  "expiresInSec": 300,
  "maxAttempts": 5,
  "providerMode": "sandbox",
  "demoCode": "4821"
}
```

#### `POST /api/auth/sms/verify` — Подтверждение SMS-кода (лимит 5 попыток)
**Request:**
```json
{
  "phone": "+77012345678",
  "code": "4821"
}
```
**Response `200 OK`:** `{ "user": { ... }, "sessionId": "uuid" }`  
При неверном коде: `400 INVALID_OTP` (`details.attemptsLeft`), на 5-й неудачной попытке — `429 OTP_ATTEMPTS_EXCEEDED`.

#### `POST /api/auth/password/reset-confirm` — Восстановление пароля по SMS
Предварительно вызывается `POST /api/auth/sms/request` с `purpose: "password_reset"`. Отзывает все предыдущие сессии пользователя и создаёт новую.
**Request:**
```json
{
  "phone": "+77012345678",
  "code": "4821",
  "newPassword": "newStrongPassword1"
}
```
**Response `200 OK`:** `{ "ok": true, "user": { ... }, "sessionId": "uuid" }`

#### `POST /api/auth/social/google` | `/apple` | `/telegram` — Отдельные сценарии соцвхода
**Request:**
```json
{
  "simulateError": false
}
```
**Response `200 OK`:**
```json
{
  "provider": "google",
  "providerMode": "sandbox",
  "user": { ... },
  "sessionId": "uuid"
}
```
При `simulateError: true` возвращает `502 SOCIAL_AUTH_FAILED`.

#### `POST /api/auth/logout` — Выход (требует авторизацию)
**Request:** `{ "all": false }` (`true` — завершить все сессии на всех устройствах).  
**Response `200 OK`:** `{ "ok": true, "all": false }`

---

### 4.2. Профиль, безопасность и сессии (`/api/me/*`, `/api/users/*`)

Все маршруты `/api/me*` требуют авторизацию (`401 UNAUTHORIZED` без сессии).

#### `GET /api/me` — Текущий профиль
**Response `200 OK`:** `{ "user": { ... }, "sessionId": "uuid" }`

#### `PATCH /api/me` — Редактирование профиля
**Request:**
```json
{
  "name": "Данияр Сапаров",
  "email": "daniyar.s@mail.kz",
  "city": "Алматы",
  "role": "Владелец"
}
```
**Response `200 OK`:** `{ "user": { ... } }`

#### `POST /api/me/avatar` и `DELETE /api/me/avatar`
- `POST`: `multipart/form-data`, поле `file` (только `image/jpeg` или `image/png`, до 5 МБ).
- **Response `200 OK`:** `{ "user": { ... }, "media": { "mediaId": "uuid", "url": "/api/media/uuid", ... } }`

#### `POST /api/me/phone/request-change` и `POST /api/me/phone/confirm-change`
1. `POST /api/me/phone/request-change` → `{ "phone": "+77079998877" }` → `200 OK` с `demoCode` (в sandbox).
2. `POST /api/me/phone/confirm-change` → `{ "phone": "+77079998877", "code": "1234" }` → `200 OK` с обновлённым `user`.

#### `PATCH /api/me/password` — Смена пароля
**Request:**
```json
{
  "currentPassword": "password123",
  "newPassword": "newPassword123"
}
```
**Response `200 OK`:** `{ "ok": true }`

#### `GET /api/me/sessions` — Список активных устройств
**Response `200 OK`:**
```json
{
  "sessions": [
    {
      "id": "uuid",
      "deviceName": "MacBook / macOS",
      "deviceType": "desktop",
      "browser": "Chrome",
      "city": "Алматы",
      "ip": "127.0.0.1",
      "createdAt": "2026-12-09T17:00:00.000Z",
      "lastActiveAt": "2026-12-09T17:05:00.000Z",
      "current": true
    }
  ]
}
```

#### `DELETE /api/me/sessions/:sessionId` — Завершить выбранную сессию
**Response `200 OK`:** `{ "ok": true, "revokedCurrent": false }`

#### `DELETE /api/me/sessions` — Завершить все другие сессии
Query `?includeCurrent=true` завершает и текущую.  
**Response `200 OK`:** `{ "ok": true, "revokedCount": 2 }`

#### `DELETE /api/me` — Удаление аккаунта
Проверяет текущие и будущие аренды через `server/lib/rentalsAdapter.js` (интеграция с модулем Адылжана).  
- Если есть активные/будущие аренды → `409 ACTIVE_RENTALS_EXIST`.
- Иначе мягко удаляет аккаунт, очищает персональные данные и отзывает все сессии → `200 OK` `{ "ok": true }`.

#### `GET /api/users/:id/public` — Публичный профиль (без авторизации, для других модулей)
Никогда не отдаёт телефон, email или пароль.
**Response `200 OK`:**
```json
{
  "user": {
    "id": "uuid",
    "name": "Ерлан Ахметов",
    "city": "Алматы",
    "role": "Владелец",
    "systemRole": "user",
    "photo": null,
    "rating": 4.9,
    "online": true,
    "lastSeenAt": "2026-12-09T17:05:00.000Z"
  }
}
```

---

### 4.3. Чаты и приватные вложения (`/api/chats/*`, `/api/media/*`)

Все маршруты `/api/chats/*` требуют авторизацию и проверяют участие пользователя в диалоге (третий пользователь получает `403 FORBIDDEN`).

#### `GET /api/chats?tab=all&q=` — Список диалогов пользователя
- `tab`: `all` | `unread` | `archive` | `all_including_archive`
- `q`: поиск по имени, названию объявления и тексту сообщений.
**Response `200 OK`:** `{ "chats": [ ... ], "unreadTotal": 2 }`

#### `POST /api/chats` — Открыть или продолжить диалог
- По объявлению/брони:
```json
{
  "kind": "listing",
  "listingId": "1",
  "bookingId": "B-8012",
  "ownerUserId": "22222222-2222-4222-8222-222222222222",
  "listingSnapshot": {
    "title": "Гараж 18 м² у Достык Плаза",
    "address": "пр. Достык 132",
    "price": "45 000 ₸ / мес"
  }
}
```
- Чат поддержки: `{ "kind": "support" }`
**Response `201 Created` (или `200 OK` если диалог уже существует):** `{ "chat": { ... } }`

#### `GET /api/chats/:id` — Получить диалог и историю сообщений
**Response `200 OK`:** `{ "chat": { ... } }` (`403 FORBIDDEN` для неучастников).

#### `POST /api/chats/:id/messages` — Отправить сообщение
- Текст (`application/json`): `{ "text": "Здравствуйте! Свободно с понедельника?" }`
- Текст + файл (`multipart/form-data`): поля `text` и `file` (до 20 МБ).
- При отправке автоматически создаёт уведомление собеседнику (идемпотентно по `chat-msg:<messageId>`) и пушит событие в WebSocket.
**Response `201 Created`:**
```json
{
  "message": {
    "id": "uuid",
    "from": "me",
    "text": "Здравствуйте! Свободно с понедельника?",
    "img": null,
    "attachment": {
      "mediaId": "uuid",
      "url": "/api/media/uuid",
      "name": "photo.jpg",
      "mimeType": "image/jpeg",
      "size": 124500,
      "isImage": true
    },
    "time": "22:15",
    "status": "sent",
    "createdAt": "2026-12-09T17:15:00.000Z"
  }
}
```

#### Вспомогательные действия с чатом
- `POST /api/chats/:id/read` — отметить чат прочитанным (рассылает `chat:read` собеседнику по WS).
- `PATCH /api/chats/:id/draft` — `{ "draft": "недописанный текст" }` — сохранить черновик.
- `PATCH /api/chats/:id/archive` — `{ "archived": true }` — перенести в архив / вернуть.
- `DELETE /api/chats/:id` — удалить диалог **только для текущего пользователя**.
- `POST /api/chats/:id/report` — `{ "reason": "Спам", "details": "..." }` — жалоба модераторам (`201 Created`).

#### `POST /api/media` и `GET /api/media/:id`
- `POST /api/media` (`multipart/form-data`: `file`, `scope`: `avatar|chat_attachment|listing|review`, `chatId?`) — загружает файл и возвращает `mediaId` и `url`.
- `GET /api/media/:id` — для `visibility='public'` (аватары) доступен всем, для `visibility='private'` (вложения чатов) — **только участникам данного чата**, владельцу файла и модератору (`403 FORBIDDEN` для остальных).

---

### 4.4. Уведомления, матрица каналов и шина событий

#### `GET /api/notifications?tab=all`
- `tab`: `all` | `unread` | `rentals` | `listings` | `messages`
**Response `200 OK`:**
```json
{
  "notifications": [ ... ],
  "unreadCount": 2
}
```

#### `PATCH /api/notifications/:id/read` и `POST /api/notifications/read-all`
Отмечают одно или все уведомления прочитанными и синхронизируют `unreadCount` по WebSocket между вкладками.

#### `GET /api/me/notification-settings` и `PUT /api/me/notification-settings`
**Request (`PUT`):**
```json
{
  "matrix": {
    "chat":   { "push": true,  "tg": true,  "sms": false, "email": false },
    "status": { "push": true,  "tg": true,  "sms": true,  "email": true  },
    "remind": { "push": true,  "tg": true,  "sms": true,  "email": false },
    "promo":  { "push": false, "tg": false, "sms": false, "email": true  }
  },
  "telegramConnected": true,
  "telegramUsername": "@daniyar_s"
}
```

#### `POST /api/events` — Приём доменных событий других модулей (идемпотентно по `eventId`)
**Request:**
```json
{
  "eventId": "booking-approved:B-8012",
  "eventType": "booking.approved",
  "sourceModule": "adylzhan",
  "targetUserIds": ["11111111-1111-4111-8111-111111111111"],
  "chatId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  "systemMessage": { "kind": "ok", "text": "Владелец одобрил заявку" },
  "notification": {
    "kind": "request",
    "category": "rentals",
    "title": "Заявка одобрена",
    "body": "Можно переходить к оплате",
    "actionLabel": "Оплатить",
    "actionTo": "/checkout/1",
    "actionPrimary": true
  }
}
```
- Первый вызов → `201 Created` `{ "deduplicated": false, "notificationsCount": 1, "systemMessageId": "uuid" }`
- Повторный вызов с тем же `eventId` → `200 OK` `{ "deduplicated": true, "notificationsCount": 0 }` (дубли не создаются).

---

## 5. WebSocket-протокол (`/ws`)

Подключение: `ws://localhost:3001/ws` (или через Vite proxy `ws://localhost:5173/ws`).  
Авторизация выполняется автоматически по HttpOnly cookie `ss_session` (либо `?token=<rawToken>`). При невалидной сессии соединение закрывается с кодом `4001`, при отзыве сессии — `4003`.

### Сообщения от клиента → серверу
```json
{ "type": "ping" }
{ "type": "typing", "chatId": "uuid", "isTyping": true }
```

### События от сервера → клиенту
| `type` | Поля | Назначение |
|---|---|---|
| `connected` | `userId`, `sessionId` | Подтверждение успешного подключения |
| `pong` | `ts` | Ответ на heartbeat `ping` |
| `presence` | `userId`, `online`, `lastSeenAt` | Собеседник зашёл в сеть / вышел |
| `chat:typing` | `chatId`, `userId`, `isTyping` | Индикатор «печатает…» |
| `chat:message` | `chatId`, `message` | Новое сообщение (обычное или системное) |
| `chat:read` | `chatId`, `readerUserId`, `readAt` | Собеседник прочитал чат (обновление галочек `✓✓`) |
| `notification:new` | `notification`, `unreadCount` | Новое уведомление + актуальный счётчик |
| `notification:read` | `id`, `unreadCount` | Уведомление прочитано в другой вкладке |
| `notification:read_all` | `unreadCount: 0` | Все уведомления прочитаны |
| `session:revoked` | `sessionId?` | Сессия завершена — клиент должен разлогиниться |

---

## 6. Гайд по интеграции для остальных участников команды

1. **Проверка авторизации и ролей в ваших роутах:**
   ```js
   import { requireAuth, requireRole } from '../middleware/auth.js'

   router.post('/owner/listings', requireAuth, handler)
   router.post('/moderation/:id/decision', requireRole('moderator', 'admin'), handler)
   ```
   В обработчике доступен `req.user` (`id`, `phone`, `name`, `role`, `city`, `email`) и `req.sessionId`.

2. **Отправка событий и системных сообщений (Амиржан — модерация, Адылжан — бронь/оплата/напоминания):**
   ```js
   import { emitDomainEvent } from '../services/events.js'

   await emitDomainEvent({
     eventId: `moderation:${listingId}:${decision}`,
     eventType: 'listing.moderated',
     sourceModule: 'amirzhan',
     targetUserIds: [ownerUserId],
     notification: { ... },
   })
   ```

3. **Подключение проверки активных аренд при удалении аккаунта (Адылжан):**
   Либо создайте таблицу `rentals` в PostgreSQL (адаптер `server/lib/rentalsAdapter.js` обнаружит её автоматически), либо зарегистрируйте свой чекер через `registerRentalsChecker(fn)`.

4. **Подключение своих роутеров в общий сервер:**
   Смонтируйте роутер в `server/app.js` (например, `app.use('/api/listings', listingsRouter)`) и добавьте префикс в `API_PROXY_PATHS` в `vite.config.js`.
