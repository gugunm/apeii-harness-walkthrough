import { eq } from 'drizzle-orm'
import { db, families, user } from '@apeii/db'
import { Hono } from 'hono'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { app } from '../app'
import { requireFamily, type FamilyEnv } from './family-guard'

const origin = 'http://localhost:5174'
const stamp = Date.now()
const aEmail = `guard-a-${stamp}@example.com`
const bEmail = `guard-b-${stamp}@example.com`
const cEmail = `guard-c-${stamp}@example.com`
const dEmail = `guard-d-${stamp}@example.com`

let aToken = ''
let bToken = ''
let cToken = ''
let dToken = ''
let familyAId = ''
let familyCId = ''
let cMemberId = ''

async function signUp(email: string, name: string): Promise<string> {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name }),
  })

  return response.headers.get('set-auth-token') ?? ''
}

beforeAll(async () => {
  aToken = await signUp(aEmail, 'Guard A')
  cToken = await signUp(cEmail, 'Guard C')
  dToken = await signUp(dEmail, 'Guard D')

  const familyA = await app.request('/api/families', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${aToken}`, origin },
    body: JSON.stringify({ name: 'Family A' }),
  })
  familyAId = ((await familyA.json()) as { id: string }).id

  await app.request('/api/families/mine/members', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${aToken}`, origin },
    body: JSON.stringify({
      displayName: 'Budi',
      role: 'member',
      email: bEmail,
      password: 'password2',
    }),
  })

  const signIn = await app.request('/api/auth/sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email: bEmail, password: 'password2' }),
  })
  bToken = signIn.headers.get('set-auth-token') ?? ''

  const familyC = await app.request('/api/families', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${cToken}`, origin },
    body: JSON.stringify({ name: 'Family C' }),
  })
  familyCId = ((await familyC.json()) as { id: string }).id

  const cMembers = await app.request('/api/families/mine/members', {
    headers: { authorization: `Bearer ${cToken}`, origin },
  })
  cMemberId = ((await cMembers.json()) as { id: string }[])[0].id
})

afterAll(async () => {
  if (familyAId) {
    await db.delete(families).where(eq(families.id, familyAId))
  }

  if (familyCId) {
    await db.delete(families).where(eq(families.id, familyCId))
  }

  for (const email of [aEmail, bEmail, cEmail, dEmail]) {
    await db.delete(user).where(eq(user.email, email))
  }
})

const probe = new Hono<FamilyEnv>()

probe.use('/guarded', requireFamily())
probe.get('/guarded', (c) =>
  c.json({ familyId: c.get('familyId'), role: c.get('role'), userId: c.get('userId') }),
)

probe.use('/parent-only', requireFamily({ parent: true }))
probe.get('/parent-only', (c) => c.text('ok'))

describe('requireFamily', () => {
  test('returns 401 without a token', async () => {
    const response = await probe.request('/guarded', { headers: { origin } })

    expect(response.status).toBe(401)
  })

  test('returns 404 for a user without a family', async () => {
    const response = await probe.request('/guarded', {
      headers: { authorization: `Bearer ${dToken}`, origin },
    })

    expect(response.status).toBe(404)
  })

  test('sets familyId and role for a parent', async () => {
    const response = await probe.request('/guarded', {
      headers: { authorization: `Bearer ${aToken}`, origin },
    })

    expect(response.status).toBe(200)

    const body = (await response.json()) as { familyId: string; role: string }
    expect(body.familyId).toBe(familyAId)
    expect(body.role).toBe('parent')
  })

  test('sets role member for a member', async () => {
    const response = await probe.request('/guarded', {
      headers: { authorization: `Bearer ${bToken}`, origin },
    })

    expect(response.status).toBe(200)

    const body = (await response.json()) as { familyId: string; role: string }
    expect(body.familyId).toBe(familyAId)
    expect(body.role).toBe('member')
  })

  test('parent-only returns 403 for a member', async () => {
    const response = await probe.request('/parent-only', {
      headers: { authorization: `Bearer ${bToken}`, origin },
    })

    expect(response.status).toBe(403)
  })

  test('parent-only lets a parent through', async () => {
    const response = await probe.request('/parent-only', {
      headers: { authorization: `Bearer ${aToken}`, origin },
    })

    expect(response.status).toBe(200)
  })
})

describe('family guard keeps two families apart', () => {
  test('family A reads its own family', async () => {
    const response = await app.request('/api/families/mine', {
      headers: { authorization: `Bearer ${aToken}`, origin },
    })

    expect(response.status).toBe(200)
    expect(((await response.json()) as { id: string }).id).toBe(familyAId)
  })

  test('family A reads its own members only', async () => {
    const response = await app.request('/api/families/mine/members', {
      headers: { authorization: `Bearer ${aToken}`, origin },
    })

    expect(response.status).toBe(200)

    const members = (await response.json()) as { id: string }[]
    expect(members).toHaveLength(2)
    expect(members.find((m) => m.id === cMemberId)).toBeUndefined()
  })

  test('family A cannot read family C', async () => {
    const response = await app.request('/api/families/mine', {
      headers: { authorization: `Bearer ${cToken}`, origin },
    })

    expect(response.status).toBe(200)

    const body = (await response.json()) as { id: string }
    expect(body.id).toBe(familyCId)
    expect(body.id).not.toBe(familyAId)
  })

  test('family A cannot remove family C members (404)', async () => {
    const response = await app.request(`/api/families/mine/members/${cMemberId}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${aToken}`, origin },
    })

    expect(response.status).toBe(404)
  })
})
