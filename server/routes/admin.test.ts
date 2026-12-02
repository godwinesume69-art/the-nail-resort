import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import bcrypt from 'bcryptjs'
import express from 'express'
import { test } from 'node:test'
import adminRouter from './admin.js'

test('booking, schedule, homepage, and price-menu endpoints remain protected by admin authentication', async (context) => {
  const app = express()
  app.use(express.json())
  app.use('/api/admin', adminRouter)
  const server = app.listen(0, '127.0.0.1')
  context.after(() => server.close())
  await once(server, 'listening')

  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const protectedRequests: Array<[string, string, string?]> = [
    ['PATCH', '/api/admin/bookings/TNS-261129-7Q4K2M8N/status', JSON.stringify({ action: 'confirm_booking' })],
    ['GET', '/api/admin/bookings/TNS-261129-7Q4K2M8N'],
    ['DELETE', '/api/admin/bookings/TNS-261129-7Q4K2M8N'],
    ['GET', '/api/admin/menu'],
    ['POST', '/api/admin/menu', JSON.stringify({})],
    ['PATCH', '/api/admin/menu/507f1f77bcf86cd799439011', JSON.stringify({})],
    ['DELETE', '/api/admin/menu/507f1f77bcf86cd799439011'],
    ['GET', '/api/admin/schedule'],
    ['PUT', '/api/admin/schedule/settings', JSON.stringify({})],
    ['PUT', '/api/admin/schedule/overrides/2026-12-07', JSON.stringify({ closed: true })],
    ['POST', '/api/admin/schedule/overrides/2026-12-07/blocks', JSON.stringify({})],
    ['DELETE', '/api/admin/schedule/overrides/2026-12-07'],
    ['DELETE', '/api/admin/schedule/overrides/2026-12-07/blocks/507f1f77bcf86cd799439011'],
    ['GET', '/api/admin/homepage'],
    ['POST', '/api/admin/homepage/images/hero'],
    ['DELETE', '/api/admin/homepage/images/hero'],
  ]

  for (const [method, path, body] of protectedRequests) {
    const response = await fetch(`http://127.0.0.1:${address.port}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body,
    })
    assert.equal(response.status, 401, `${method} ${path}`)
    assert.deepEqual(await response.json(), {
      error: 'UNAUTHORIZED',
      message: 'Please sign in to continue.',
    })
  }
})

test('admin login issues a JWT cookie, session authenticates, and logout clears the cookie', async (context) => {
  const originalEnvironment = {
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD_HASH: process.env.ADMIN_PASSWORD_HASH,
    JWT_SECRET: process.env.JWT_SECRET,
  }
  const email = 'studio-admin@example.test'
  const password = 'test-only-password-not-real'
  process.env.ADMIN_EMAIL = email
  process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash(password, 4)
  process.env.JWT_SECRET = randomBytes(32).toString('hex')
  context.after(() => {
    for (const [key, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  const app = express()
  app.use(express.json())
  app.use('/api/admin', adminRouter)
  const server = app.listen(0, '127.0.0.1')
  context.after(() => server.close())
  await once(server, 'listening')

  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const baseUrl = `http://127.0.0.1:${address.port}/api/admin`

  const unauthenticated = await fetch(`${baseUrl}/session`)
  assert.equal(unauthenticated.status, 401)

  const login = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.toUpperCase(), password }),
  })
  assert.equal(login.status, 200)
  assert.deepEqual(await login.json(), { admin: { email } })

  const cookieHeader = login.headers.get('set-cookie')
  assert.ok(cookieHeader)
  assert.match(cookieHeader, /HttpOnly/i)
  assert.match(cookieHeader, /SameSite=Strict/i)
  assert.match(cookieHeader, /Path=\/api\/admin/i)
  const cookie = cookieHeader.split(';', 1)[0]

  const session = await fetch(`${baseUrl}/session`, { headers: { Cookie: cookie } })
  assert.equal(session.status, 200)
  assert.deepEqual(await session.json(), { admin: { email } })

  const logout = await fetch(`${baseUrl}/logout`, {
    method: 'POST',
    headers: { Cookie: cookie },
  })
  assert.equal(logout.status, 200)
  assert.deepEqual(await logout.json(), { success: true })
  assert.match(logout.headers.get('set-cookie') ?? '', /Expires=Thu, 01 Jan 1970/i)

  const afterLogout = await fetch(`${baseUrl}/session`)
  assert.equal(afterLogout.status, 401)
})
