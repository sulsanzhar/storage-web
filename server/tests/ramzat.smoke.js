import assert from 'node:assert/strict'
import http from 'node:http'
import { createApp } from '../app.js'
import { pool } from '../db/pool.js'
import { seedDatabase } from '../db/seed.js'
import { wsHub } from '../ws/hub.js'

function createClient(baseUrl) {
  let cookie = ''
  return {
    async req(path, { method = 'GET', body, headers = {}, isFormData = false } = {}) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          ...(cookie ? { cookie } : {}),
          ...(!isFormData && body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      })
      const setCookie = res.headers.get('set-cookie')
      if (setCookie) {
        const pair = setCookie.split(';')[0]
        if (pair.includes('=;')) cookie = ''
        else cookie = pair
      }
      const text = await res.text()
      let json = null
      try {
        json = text ? JSON.parse(text) : null
      } catch {
      }
      return { status: res.status, json, text }
    },
    getCookie: () => cookie,
  }
}

async function run() {
  await seedDatabase()
  const app = createApp()
  const server = http.createServer(app)
  wsHub.attach(server)

  await new Promise((resolve) => server.listen(0, resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    const renter = createClient(baseUrl)
    const owner = createClient(baseUrl)
    const outsider = createClient(baseUrl)

    // 1. Login renter & owner & outsider
    const rLogin = await renter.req('/api/auth/login', {
      method: 'POST',
      body: { phone: '+77012345678', password: 'password123' },
    })
    assert.equal(rLogin.status, 200, 'Renter login failed')

    const oLogin = await owner.req('/api/auth/login', {
      method: 'POST',
      body: { phone: '+77015555678', password: 'password123' },
    })
    assert.equal(oLogin.status, 200, 'Owner login failed')

    const u3Login = await outsider.req('/api/auth/login', {
      method: 'POST',
      body: { phone: '+77050003318', password: 'password123' },
    })
    assert.equal(u3Login.status, 200, 'Outsider login failed')

    // 2. Test provider error simulation (SMS & Google)
    const smsErr = await createClient(baseUrl).req('/api/auth/sms/request', {
      method: 'POST',
      body: { phone: '+77012345678', simulateError: true },
    })
    assert.equal(smsErr.status, 503, 'SMS error simulation should return 503')

    const googleErr = await createClient(baseUrl).req('/api/auth/social/google', {
      method: 'POST',
      body: { simulateError: true },
    })
    assert.equal(googleErr.status, 502, 'Google error simulation should return 502')

    // 3. Open listing chat & send message + private attachment
    const opened = await renter.req('/api/chats', {
      method: 'POST',
      body: {
        kind: 'listing',
        listingId: '99',
        ownerUserId: oLogin.json.user.id,
        listingSnapshot: { title: 'Тестовый бокс 10 м²', address: 'ул. Абая 10', price: '30 000 ₸ / мес' },
      },
    })
    assert.ok([200, 201].includes(opened.status), 'Open chat failed')
    const chatId = opened.json.chat.id

    const fd = new FormData()
    fd.append('text', 'Привет! Свободно с понедельника?')
    fd.append('file', new Blob(['hello attachment'], { type: 'text/plain' }), 'note.txt')
    const sent = await renter.req(`/api/chats/${chatId}/messages`, {
      method: 'POST',
      body: fd,
      isFormData: true,
    })
    assert.equal(sent.status, 201, 'Send message with attachment failed')
    const mediaUrl = sent.json.message.attachment.url

    // 4. Owner reads chat & accesses private attachment
    const ownerChat = await owner.req(`/api/chats/${chatId}`)
    assert.equal(ownerChat.status, 200, 'Owner should see chat')
    assert.ok(ownerChat.json.chat.unread >= 1, 'Owner should have unread message')

    const ownerMedia = await owner.req(mediaUrl)
    assert.equal(ownerMedia.status, 200, 'Owner should access private attachment')

    const readRes = await owner.req(`/api/chats/${chatId}/read`, { method: 'POST' })
    assert.equal(readRes.status, 200)

    // 5. Outsider is strictly forbidden from chat and private attachment
    const outChat = await outsider.req(`/api/chats/${chatId}`)
    assert.equal(outChat.status, 403, 'Outsider must get 403 on foreign chat')

    const outMedia = await outsider.req(mediaUrl)
    assert.equal(outMedia.status, 403, 'Outsider must get 403 on private chat attachment')

    // 6. Idempotent domain event by eventId
    const evId = `test-event-${Date.now()}`
    const ev1 = await owner.req('/api/events', {
      method: 'POST',
      body: {
        eventId: evId,
        eventType: 'booking.approved',
        sourceModule: 'adylzhan',
        targetUserIds: [rLogin.json.user.id],
        chatId,
        systemMessage: { kind: 'ok', text: 'Владелец подтвердил тестовую заявку' },
        notification: {
          kind: 'request',
          category: 'rentals',
          title: 'Заявка одобрена',
          body: 'Тестовый бокс 10 м² готов к оплате',
          actionLabel: 'Перейти',
          actionTo: `/messages?chat=${chatId}`,
        },
      },
    })
    assert.equal(ev1.status, 201)
    assert.equal(ev1.json.deduplicated, false)

    const ev2 = await owner.req('/api/events', {
      method: 'POST',
      body: {
        eventId: evId,
        eventType: 'booking.approved',
        sourceModule: 'adylzhan',
        targetUserIds: [rLogin.json.user.id],
        chatId,
        systemMessage: { kind: 'ok', text: 'Владелец подтвердил тестовую заявку' },
      },
    })
    assert.equal(ev2.status, 200)
    assert.equal(ev2.json.deduplicated, true, 'Duplicate eventId must be deduplicated')

    // 7. Revoked session stops working immediately
    const sessions = await outsider.req('/api/me/sessions')
    assert.equal(sessions.status, 200)
    assert.ok(sessions.json.sessions.length >= 1)

    const logoutOut = await outsider.req('/api/auth/logout', { method: 'POST', body: { all: false } })
    assert.equal(logoutOut.status, 200)

    const afterLogout = await outsider.req('/api/me')
    assert.equal(afterLogout.status, 401, 'Revoked session must return 401')

    console.log('✅ All Ramzat backend smoke tests passed!')
  } finally {
    server.close()
    await pool.end()
  }
}

run().catch((err) => {
  console.error('❌ Smoke test failed:', err)
  process.exit(1)
})
