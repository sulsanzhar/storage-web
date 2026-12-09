import { fileURLToPath } from 'node:url'
import { pool, withTransaction } from './pool.js'
import { runMigrations } from './migrate.js'
import { hashPassword } from '../lib/crypto.js'

export const DEFAULT_NOTIFICATION_MATRIX = {
  chat: { push: true, tg: true, sms: false, email: false },
  status: { push: true, tg: true, sms: true, email: true },
  remind: { push: true, tg: true, sms: true, email: false },
  promo: { push: false, tg: false, sms: false, email: true },
}

export const SEED_USERS = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    phone: '+77012345678',
    name: 'Данияр Сапаров',
    email: 'daniyar.s@mail.kz',
    city: 'Алматы',
    role: 'user',
    primary_intent: 'Арендатор',
    rating: 4.9,
    password: 'password123',
    telegram_connected: true,
    telegram_username: '@daniyar_s',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    phone: '+77015555678',
    name: 'Ерлан Ахметов',
    email: 'erlan.a@mail.kz',
    city: 'Алматы',
    role: 'user',
    primary_intent: 'Владелец',
    rating: 4.9,
    password: 'password123',
    telegram_connected: true,
    telegram_username: '@erlan_owner',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    phone: '+77050003318',
    name: 'Тимур Жумабаев',
    email: 'timur.zh@mail.kz',
    city: 'Алматы',
    role: 'user',
    primary_intent: 'Владелец',
    rating: 4.8,
    password: 'password123',
    telegram_connected: false,
    telegram_username: null,
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    phone: '+77001112233',
    name: 'Дана Омарова',
    email: 'moderator@storagespaces.kz',
    city: 'Алматы',
    role: 'moderator',
    primary_intent: 'Модератор',
    rating: 5.0,
    password: 'password123',
    telegram_connected: false,
    telegram_username: null,
  },
  {
    id: '55555555-5555-4555-8555-555555555555',
    phone: '+77000000000',
    name: 'Служба поддержки',
    email: 'support@storagespaces.kz',
    city: 'Алматы',
    role: 'support',
    primary_intent: 'Поддержка',
    rating: 5.0,
    password: 'password123',
    telegram_connected: false,
    telegram_username: null,
  },
]

export async function seedDatabase() {
  await runMigrations()

  await withTransaction(async (client) => {
    for (const u of SEED_USERS) {
      const pwHash = await hashPassword(u.password)
      await client.query(
        `
        INSERT INTO users (id, phone, phone_verified, password_hash, name, email, city, role, primary_intent, rating, terms_accepted_at)
        VALUES ($1, $2, TRUE, $3, $4, $5, $6, $7, $8, $9, NOW())
        ON CONFLICT (phone) DO UPDATE SET
          name = EXCLUDED.name,
          email = EXCLUDED.email,
          role = EXCLUDED.role,
          primary_intent = EXCLUDED.primary_intent
        `,
        [u.id, u.phone, pwHash, u.name, u.email, u.city, u.role, u.primary_intent, u.rating],
      )

      await client.query(
        `
        INSERT INTO notification_settings (user_id, matrix, telegram_connected, telegram_username)
        VALUES ($1, $2::jsonb, $3, $4)
        ON CONFLICT (user_id) DO NOTHING
        `,
        [u.id, JSON.stringify(DEFAULT_NOTIFICATION_MATRIX), u.telegram_connected, u.telegram_username],
      )
    }

    const renterId = SEED_USERS[0].id
    const ownerId = SEED_USERS[1].id
    const supportId = SEED_USERS[4].id

    // Demo listing chat between Daniyar (renter) and Erlan (owner)
    const chatListingId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
    await client.query(
      `
      INSERT INTO chats (id, kind, listing_id, booking_id, listing_snapshot)
      VALUES ($1, 'listing', '1', 'B-8012', $2::jsonb)
      ON CONFLICT (id) DO NOTHING
      `,
      [
        chatListingId,
        JSON.stringify({
          id: 1,
          title: 'Гараж 18 м² у Достык Плаза',
          address: 'пр. Достык 132',
          price: '45 000 ₸ / мес',
          booking: { label: 'Бронь подтверждена', period: '15.10 – 15.11.2026' },
        }),
      ],
    )

    await client.query(
      `
      INSERT INTO chat_participants (chat_id, user_id, participant_role)
      VALUES ($1, $2, 'renter'), ($1, $3, 'owner')
      ON CONFLICT (chat_id, user_id) DO NOTHING
      `,
      [chatListingId, renterId, ownerId],
    )

    const existingMsgs = await client.query('SELECT COUNT(*)::int AS cnt FROM messages WHERE chat_id = $1', [chatListingId])
    if (existingMsgs.rows[0].cnt === 0) {
      await client.query(
        `
        INSERT INTO messages (chat_id, sender_user_id, sender_type, system_kind, body, created_at)
        VALUES
          ($1, $2, 'user', NULL, 'Добрый вечер! Поместятся 2 велосипеда и 10 коробок? Хочу арендовать с 15 октября.', NOW() - INTERVAL '1 day'),
          ($1, $3, 'user', NULL, 'Добрый вечер! Да, с большим запасом. Высота 2.5 м, велосипеды можно повесить на крючки.', NOW() - INTERVAL '23 hours'),
          ($1, NULL, 'system', 'ok', 'Владелец одобрил заявку', NOW() - INTERVAL '22 hours'),
          ($1, NULL, 'system', 'pay', 'Оплата успешно проведена до 15.11.2026', NOW() - INTERVAL '21 hours'),
          ($1, $2, 'user', NULL, 'Доброе утро! Подскажите, как заехать на территорию?', NOW() - INTERVAL '2 hours'),
          ($1, $3, 'user', NULL, 'Въезд со стороны ул. Жолдасбекова, шлагбаум откроется по номеру авто. Код замка пришлю в день заезда.', NOW() - INTERVAL '1 hour')
        `,
        [chatListingId, renterId, ownerId],
      )
    }

    // Demo support chat for Daniyar
    const chatSupportId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'
    await client.query(
      `
      INSERT INTO chats (id, kind, listing_snapshot)
      VALUES ($1, 'support', NULL)
      ON CONFLICT (id) DO NOTHING
      `,
      [chatSupportId],
    )
    await client.query(
      `
      INSERT INTO chat_participants (chat_id, user_id, participant_role)
      VALUES ($1, $2, 'renter'), ($1, $3, 'support')
      ON CONFLICT (chat_id, user_id) DO NOTHING
      `,
      [chatSupportId, renterId, supportId],
    )
    const supportMsgs = await client.query('SELECT COUNT(*)::int AS cnt FROM messages WHERE chat_id = $1', [chatSupportId])
    if (supportMsgs.rows[0].cnt === 0) {
      await client.query(
        `
        INSERT INTO messages (chat_id, sender_user_id, sender_type, body, created_at)
        VALUES ($1, $2, 'user', 'Добро пожаловать в Storage Spaces! Если появятся вопросы по аренде или размещению — пишите сюда.', NOW() - INTERVAL '3 days')
        `,
        [chatSupportId, supportId],
      )
    }

    // Demo notifications for Daniyar and Erlan
    const demoNotifs = [
      {
        user_id: renterId,
        event_id: 'seed-notif-1',
        kind: 'message',
        category: 'messages',
        title: 'Новое сообщение от Ерлан А.',
        body: '«Въезд со стороны ул. Жолдасбекова, шлагбаум откроется по номеру авто…»',
        action_label: 'Открыть чат',
        action_to: `/messages?chat=${chatListingId}`,
        action_primary: false,
        is_read: false,
      },
      {
        user_id: renterId,
        event_id: 'seed-notif-2',
        kind: 'rent',
        category: 'rentals',
        title: 'Аренда гаража заканчивается через 3 дня',
        body: 'Гараж 18 м² у Достык Плаза · до 15.11.2026',
        action_label: 'Продлить аренду',
        action_to: '/checkout/1?start=2026-11-15&months=1',
        action_primary: true,
        is_read: false,
      },
      {
        user_id: ownerId,
        event_id: 'seed-notif-owner-1',
        kind: 'request',
        category: 'listings',
        title: 'Новая заявка на «Гараж 18 м² у Достык Плаза»',
        body: 'Данияр С. · на 1 месяц · ответьте в течение 24 ч',
        action_label: 'Открыть чат',
        action_to: `/messages?chat=${chatListingId}`,
        action_primary: true,
        is_read: false,
      },
    ]

    for (const n of demoNotifs) {
      await client.query(
        `
        INSERT INTO notifications (user_id, event_id, kind, category, title, body, action_label, action_to, action_primary, is_read)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (user_id, event_id) DO NOTHING
        `,
        [n.user_id, n.event_id, n.kind, n.category, n.title, n.body, n.action_label, n.action_to, n.action_primary, n.is_read],
      )
    }
  })

  console.log('[seed] test accounts, chats, and notifications ready:')
  console.log('  Renter:    +77012345678 / password123 (Данияр Сапаров)')
  console.log('  Owner:     +77015555678 / password123 (Ерлан Ахметов)')
  console.log('  Owner 2:   +77050003318 / password123 (Тимур Жумабаев)')
  console.log('  Moderator: +77001112233 / password123 (Дана Омарова)')
  console.log('  Support:   +77000000000 / password123 (Служба поддержки)')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seedDatabase()
    .then(() => pool.end())
    .catch((err) => {
      console.error('[seed] failed:', err)
      process.exit(1)
    })
}
