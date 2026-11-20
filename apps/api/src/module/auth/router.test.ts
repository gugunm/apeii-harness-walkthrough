import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { app } from '../../app'

const origin = 'http://localhost:5174'
const email = `bearer-${Date.now()}@example.com`
const password = 'password1'

let token = ''

beforeAll(async () => {
  const signUp = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password, name: 'Bearer Test' }),
  })
  token = signUp.headers.get('set-auth-token') ?? ''
})

afterAll(async () => {
  if (!token) return

  await app.request('/api/auth/sign-out', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, origin },
  })
})

describe('POST /api/auth/sign-up/email', () => {
  test('returns a bearer token', () => {
    expect(token).not.toBe('')
  })
})

describe('POST /api/auth/sign-in/email', () => {
  test('returns a bearer token', async () => {
    const response = await app.request('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ email, password }),
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('set-auth-token')).toBeTruthy()
  })
})

describe('GET /api/auth/list-sessions', () => {
  test('returns 401 without a token', async () => {
    const response = await app.request('/api/auth/list-sessions', {
      headers: { origin },
    })

    expect(response.status).toBe(401)
  })

  test('returns the session with a bearer token', async () => {
    const response = await app.request('/api/auth/get-session', {
      headers: { authorization: `Bearer ${token}`, origin },
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      user: { email },
    })
  })
})
