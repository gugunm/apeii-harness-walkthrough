import { eq } from 'drizzle-orm'
import { db, families, pushTokens, user } from '@apeii/db'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { app } from '../../app'

const origin = 'http://localhost:5174'
const stamp = Date.now()
const emails = { a: `push-a-${stamp}@example.com`, b: `push-b-${stamp}@example.com` }
const tokens = { a: '', b: '' }
const familyIds: string[] = []
const device = `fcm-token-${stamp}`

async function signUp(email: string): Promise<string> {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name: 'Push' }),
  })

  return response.headers.get('set-auth-token') ?? ''
}

function call(token: string, method: string, body: unknown) {
  return app.request('/api/push-tokens', {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, origin },
    body: JSON.stringify(body),
  })
}

async function rows() {
  return db.select().from(pushTokens).where(eq(pushTokens.token, device))
}

beforeAll(async () => {
  for (const key of ['a', 'b'] as const) {
    tokens[key] = await signUp(emails[key])

    const created = await app.request('/api/families', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${tokens[key]}`,
        origin,
      },
      body: JSON.stringify({ name: `Push Family ${key}` }),
    })

    familyIds.push(((await created.json()) as { id: string }).id)
  }
})

afterAll(async () => {
  for (const id of familyIds) {
    await db.delete(families).where(eq(families.id, id))
  }

  for (const email of Object.values(emails)) {
    await db.delete(user).where(eq(user.email, email))
  }
})

test('401 without a token and 400 for a bad body', async () => {
  const anon = await app.request('/api/push-tokens', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ token: 'x', platform: 'android' }),
  })

  expect(anon.status).toBe(401)
  expect((await call(tokens.a, 'PUT', { token: 'x', platform: 'windows' })).status).toBe(400)
})

test('register saves once, another member re-registering moves it, remove only by the owner', async () => {
  expect((await call(tokens.a, 'PUT', { token: device, platform: 'android' })).status).toBe(204)
  expect((await call(tokens.a, 'PUT', { token: device, platform: 'android' })).status).toBe(204)
  expect(await rows()).toHaveLength(1)

  // Member b of another family cannot delete a's token...
  await call(tokens.b, 'DELETE', { token: device })
  expect(await rows()).toHaveLength(1)

  // ...but the same device signing in as b moves the token to b.
  await call(tokens.b, 'PUT', { token: device, platform: 'android' })

  const [row] = await rows()

  expect(row.familyId).toBe(familyIds[1])

  await call(tokens.b, 'DELETE', { token: device })
  expect(await rows()).toHaveLength(0)
})
