import { createMemoryStore, createSession } from '@apeii/agents'
import { eq } from 'drizzle-orm'
import { db, families, user } from '@apeii/db'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { app } from '../../app'

const origin = 'http://localhost:5174'
const password = 'password1'
const stamp = Date.now()
const email = `chat-member-${stamp}@example.com`
const otherEmail = `chat-other-${stamp}@example.com`
const quietEmail = `chat-quiet-${stamp}@example.com`
const noFamilyEmail = `chat-no-family-${stamp}@example.com`

let token = ''
let otherToken = ''
let quietToken = ''
let noFamilyToken = ''
let familyId = ''

async function signUp(address: string, name: string): Promise<string> {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email: address, password, name }),
  })

  return response.headers.get('set-auth-token') ?? ''
}

/** Seeds the agent memory store directly, so history tests need no LLM. */
async function seedHistory(family: string, address: string, texts: string[]) {
  const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, address)).limit(1)

  await createMemoryStore().append({
    scope: createSession(`family:${family}:user:${row.id}`, row.id),
    runId: 'seed',
    turn: 1,
    messages: texts.map((text, index) => ({
      role: index % 2 === 0 ? 'user' : 'assistant',
      content: text,
    })),
  })

  return row.id
}

beforeAll(async () => {
  token = await signUp(email, 'Chat Member')
  otherToken = await signUp(otherEmail, 'Chat Other')
  quietToken = await signUp(quietEmail, 'Quiet Member')
  noFamilyToken = await signUp(noFamilyEmail, 'No Family Yet')

  const response = await app.request('/api/families', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, origin },
    body: JSON.stringify({ name: 'Chat Test Family' }),
  })

  familyId = ((await response.json()) as { id: string }).id

  // The other members join the family; only the first has a seeded history.
  for (const address of [otherEmail, quietEmail]) {
    await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, origin },
      body: JSON.stringify({
        displayName: address === otherEmail ? 'Other Member' : 'Quiet Member',
        role: 'member',
        email: address,
      }),
    })
  }

  await seedHistory(familyId, email, ['first message', 'first reply'])
  await seedHistory(familyId, otherEmail, ['other message', 'other reply'])
})

afterAll(async () => {
  if (familyId) {
    await db.delete(families).where(eq(families.id, familyId))
  }

  for (const address of [email, otherEmail, quietEmail, noFamilyEmail]) {
    const [row] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, address))
      .limit(1)

    if (row) {
      await createMemoryStore().clear({
        scope: createSession(`family:${familyId}:user:${row.id}`, row.id),
      })
      await db.delete(user).where(eq(user.id, row.id))
    }
  }
})

describe('POST /api/chat/messages', () => {
  test('returns 401 without a token', async () => {
    const response = await app.request('/api/chat/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ message: 'hello' }),
    })

    expect(response.status).toBe(401)
  })

  test('returns 404 when the user has no family', async () => {
    const response = await app.request('/api/chat/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${noFamilyToken}`,
        origin,
      },
      body: JSON.stringify({ message: 'hello' }),
    })

    expect(response.status).toBe(404)
  })

  test('rejects an empty message', async () => {
    const response = await app.request('/api/chat/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, origin },
      body: JSON.stringify({ message: '' }),
    })

    expect(response.status).toBe(400)
  })

  test('rejects a message longer than 2000 characters', async () => {
    const response = await app.request('/api/chat/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, origin },
      body: JSON.stringify({ message: 'a'.repeat(2001) }),
    })

    expect(response.status).toBe(400)
  })
})

describe('GET /api/chat/messages', () => {
  test('returns 401 without a token', async () => {
    const response = await app.request('/api/chat/messages', { headers: { origin } })

    expect(response.status).toBe(401)
  })

  test('returns the member history in order', async () => {
    const response = await app.request('/api/chat/messages', {
      headers: { authorization: `Bearer ${token}`, origin },
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([
      { from: 'user', text: 'first message' },
      { from: 'agent', text: 'first reply' },
    ])
  })

  test('returns only the signed-in member history', async () => {
    const response = await app.request('/api/chat/messages', {
      headers: { authorization: `Bearer ${otherToken}`, origin },
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([
      { from: 'user', text: 'other message' },
      { from: 'agent', text: 'other reply' },
    ])
  })

  test('returns an empty list when the member has no history', async () => {
    const response = await app.request('/api/chat/messages', {
      headers: { authorization: `Bearer ${quietToken}`, origin },
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([])
  })
})

describe('GET /api/chat/messages (no family)', () => {
  test('returns 404 when the user has no family', async () => {
    const response = await app.request('/api/chat/messages', {
      headers: { authorization: `Bearer ${noFamilyToken}`, origin },
    })

    expect(response.status).toBe(404)
  })
})
