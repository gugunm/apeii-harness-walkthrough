import { eq } from 'drizzle-orm'
import { db, families, mcpTokens, user } from '@apeii/db'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { app } from '../../app'
import { hashToken } from './service'

const origin = 'http://localhost:5174'
const stamp = Date.now()
const emails = { parent: `mcp-p-${stamp}@example.com`, kid: `mcp-k-${stamp}@example.com` }
const sessions = { parent: '', kid: '' }
let familyId = ''

function call(session: string, method: string, path: string, body?: unknown) {
  return app.request(path, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${session}`, origin },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function signIn(email: string): Promise<string> {
  const response = await app.request('/api/auth/sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1' }),
  })

  return response.headers.get('set-auth-token') ?? ''
}

beforeAll(async () => {
  const signUp = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email: emails.parent, password: 'password1', name: 'Parent' }),
  })

  sessions.parent = signUp.headers.get('set-auth-token') ?? ''

  const created = await call(sessions.parent, 'POST', '/api/families', { name: 'MCP Family' })

  familyId = ((await created.json()) as { id: string }).id

  await call(sessions.parent, 'POST', '/api/families/mine/members', {
    displayName: 'Kid',
    role: 'member',
    email: emails.kid,
    password: 'password1',
  })
  sessions.kid = await signIn(emails.kid)
})

afterAll(async () => {
  await db.delete(families).where(eq(families.id, familyId))

  for (const email of Object.values(emails)) {
    await db.delete(user).where(eq(user.email, email))
  }
})

test('a parent creates a token once; only its hash is stored; re-issue and revoke', async () => {
  expect(await (await call(sessions.parent, 'GET', '/api/mcp-token')).json()).toMatchObject({
    active: false,
  })

  const created = await call(sessions.parent, 'POST', '/api/mcp-token')
  const { token } = (await created.json()) as { token: string }

  expect(created.status).toBe(201)
  expect(token).toMatch(/^kinora_[\w-]{43}$/)

  const rows = await db.select().from(mcpTokens).where(eq(mcpTokens.familyId, familyId))

  expect(rows).toHaveLength(1)
  expect(rows[0]?.tokenHash).toBe(hashToken(token))
  expect(JSON.stringify(rows)).not.toContain(token)

  const status = await (await call(sessions.parent, 'GET', '/api/mcp-token')).json()

  expect(status).toMatchObject({ active: true, lastUsedAt: null })
  expect(JSON.stringify(status)).not.toContain(token)

  // Re-issue revokes the old one: one active token per family.
  await call(sessions.parent, 'POST', '/api/mcp-token')

  const after = await db.select().from(mcpTokens).where(eq(mcpTokens.familyId, familyId))

  expect(after.filter((r) => r.revokedAt === null)).toHaveLength(1)

  expect((await call(sessions.parent, 'DELETE', '/api/mcp-token')).status).toBe(204)
  expect(await (await call(sessions.parent, 'GET', '/api/mcp-token')).json()).toMatchObject({
    active: false,
  })
})

test('a member without the parent role cannot see, create or revoke a token', async () => {
  expect((await call(sessions.kid, 'GET', '/api/mcp-token')).status).toBe(403)
  expect((await call(sessions.kid, 'POST', '/api/mcp-token')).status).toBe(403)
  expect((await call(sessions.kid, 'DELETE', '/api/mcp-token')).status).toBe(403)
  expect((await app.request('/api/mcp-token', { headers: { origin } })).status).toBe(401)
})
