import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { db, families, familyMembers, user } from '@apeii/db'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { app } from '../../app'

const origin = 'http://localhost:5174'
const password = 'password1'
const stamp = Date.now()
const creatorEmail = `family-creator-${stamp}@example.com`
const otherEmail = `family-other-${stamp}@example.com`
const memberEmail = `family-member-${stamp}@example.com`
const existingEmail = `family-existing-${stamp}@example.com`

let creatorToken = ''
let otherToken = ''
let memberToken = ''
let creatorUserId = ''
let familyId = ''
let noLoginMemberId = ''

async function signUp(email: string, name: string): Promise<string> {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password, name }),
  })

  return response.headers.get('set-auth-token') ?? ''
}

beforeAll(async () => {
  creatorToken = await signUp(creatorEmail, 'Family Creator')
  otherToken = await signUp(otherEmail, 'Family Other')
  await signUp(existingEmail, 'Existing User')

  const session = await app.request('/api/auth/get-session', {
    headers: { authorization: `Bearer ${creatorToken}`, origin },
  })

  const body = (await session.json()) as { user: { id: string } }
  creatorUserId = body.user.id
})

afterAll(async () => {
  if (familyId) {
    await db.delete(families).where(eq(families.id, familyId))
  }

  await db.delete(user).where(eq(user.email, creatorEmail))
  await db.delete(user).where(eq(user.email, otherEmail))
  await db.delete(user).where(eq(user.email, memberEmail))
  await db.delete(user).where(eq(user.email, existingEmail))
})

describe('POST /api/families', () => {
  test('returns 401 without a token', async () => {
    const response = await app.request('/api/families', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ name: 'Rukun' }),
    })

    expect(response.status).toBe(401)
  })

  test('rejects a name longer than 60 characters', async () => {
    const response = await app.request('/api/families', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({ name: 'a'.repeat(61) }),
    })

    expect(response.status).toBe(400)
  })

  test('rejects an empty name', async () => {
    const response = await app.request('/api/families', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({ name: '' }),
    })

    expect(response.status).toBe(400)
  })

  test('creates a family and makes the creator a parent', async () => {
    const response = await app.request('/api/families', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({ name: 'Rukun' }),
    })

    expect(response.status).toBe(201)

    const family = (await response.json()) as { id: string; name: string; timezone: string }
    expect(family.name).toBe('Rukun')
    expect(family.timezone).toBe('Asia/Jakarta')

    familyId = family.id

    const members = await db
      .select()
      .from(familyMembers)
      .where(eq(familyMembers.familyId, familyId))

    expect(members).toHaveLength(1)
    expect(members[0].role).toBe('parent')
    expect(members[0].userId).toBe(creatorUserId)
    expect(members[0].displayName).toBe('Family Creator')

    const [familyRow] = await db
      .select({ ownerId: families.ownerId })
      .from(families)
      .where(eq(families.id, familyId))

    expect(familyRow.ownerId).toBe(creatorUserId)
  })

  test('rejects a second family for the same user', async () => {
    const response = await app.request('/api/families', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({ name: 'Another Family' }),
    })

    expect(response.status).toBe(409)
  })
})

describe('GET /api/families/mine', () => {
  test('returns 401 without a token', async () => {
    const response = await app.request('/api/families/mine', { headers: { origin } })

    expect(response.status).toBe(401)
  })

  test('returns 404 for a user without a family', async () => {
    const response = await app.request('/api/families/mine', {
      headers: { authorization: `Bearer ${otherToken}`, origin },
    })

    expect(response.status).toBe(404)
  })

  test('returns the created family', async () => {
    const response = await app.request('/api/families/mine', {
      headers: { authorization: `Bearer ${creatorToken}`, origin },
    })

    expect(response.status).toBe(200)

    const family = (await response.json()) as { id: string; name: string; role: string }
    expect(family.id).toBe(familyId)
    expect(family.name).toBe('Rukun')
    expect(family.role).toBe('parent')
  })
})

describe('POST /api/families/mine/members', () => {
  test('returns 401 without a token', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ displayName: 'Dika', role: 'member' }),
    })

    expect(response.status).toBe(401)
  })

  test('rejects a missing display name', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({ role: 'member' }),
    })

    expect(response.status).toBe(400)
  })

  test('rejects a password shorter than 8 characters', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({
        displayName: 'Dika',
        role: 'member',
        email: memberEmail,
        password: 'short',
      }),
    })

    expect(response.status).toBe(400)
  })

  test('rejects an unknown email without a password', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({ displayName: 'Dika', role: 'member', email: memberEmail }),
    })

    expect(response.status).toBe(400)
    expect(((await response.json()) as { error: string }).error).toBe('no-account')
  })

  test('creates a member without login', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({ displayName: 'Dika', role: 'member' }),
    })

    expect(response.status).toBe(201)

    const member = (await response.json()) as {
      id: string
      displayName: string
      role: string
      hasLogin: boolean
    }
    expect(member.displayName).toBe('Dika')
    expect(member.role).toBe('member')
    expect(member.hasLogin).toBe(false)

    noLoginMemberId = member.id
  })

  test('rejects a duplicate display name', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({ displayName: 'Dika', role: 'member' }),
    })

    expect(response.status).toBe(409)
  })

  test('rejects an email that already belongs to a family', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({
        displayName: 'Budi',
        role: 'member',
        email: creatorEmail,
        password: 'password2',
      }),
    })

    expect(response.status).toBe(409)
    expect(((await response.json()) as { error: string }).error).toBe('already-in-family')
  })

  test('creates a member with login', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({
        displayName: 'Budi',
        role: 'member',
        email: memberEmail,
        password: 'password2',
      }),
    })

    expect(response.status).toBe(201)

    const member = (await response.json()) as { hasLogin: boolean; role: string }
    expect(member.hasLogin).toBe(true)
    expect(member.role).toBe('member')
  })

  test('member with login can sign in and sees the family', async () => {
    const signIn = await app.request('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ email: memberEmail, password: 'password2' }),
    })

    expect(signIn.status).toBe(200)
    memberToken = signIn.headers.get('set-auth-token') ?? ''

    const mine = await app.request('/api/families/mine', {
      headers: { authorization: `Bearer ${memberToken}`, origin },
    })

    expect(mine.status).toBe(200)
    expect(((await mine.json()) as { id: string }).id).toBe(familyId)
  })

  test('a member cannot add a member', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${memberToken}`,
        origin,
      },
      body: JSON.stringify({ displayName: 'Sari', role: 'member' }),
    })

    expect(response.status).toBe(403)
  })
})

describe('GET /api/families/mine/members', () => {
  test('returns 401 without a token', async () => {
    const response = await app.request('/api/families/mine/members', { headers: { origin } })

    expect(response.status).toBe(401)
  })

  test('returns 404 for a user without a family', async () => {
    const response = await app.request('/api/families/mine/members', {
      headers: { authorization: `Bearer ${otherToken}`, origin },
    })

    expect(response.status).toBe(404)
  })

  test('lists every member with login state', async () => {
    const response = await app.request('/api/families/mine/members', {
      headers: { authorization: `Bearer ${creatorToken}`, origin },
    })

    expect(response.status).toBe(200)

    const members = (await response.json()) as {
      id: string
      displayName: string
      role: string
      hasLogin: boolean
      isOwner: boolean
    }[]

    expect(members).toHaveLength(3)

    const dika = members.find((m) => m.displayName === 'Dika')
    expect(dika?.role).toBe('member')
    expect(dika?.hasLogin).toBe(false)

    const budi = members.find((m) => m.displayName === 'Budi')
    expect(budi?.hasLogin).toBe(true)

    const creator = members.find((m) => m.displayName === 'Family Creator')
    expect(creator?.role).toBe('parent')
    expect(creator?.hasLogin).toBe(true)

    // Exactly one owner: the creator. The 1.9 rule keeps them in the family.
    expect(members.filter((m) => m.isOwner)).toHaveLength(1)
    expect(members.find((m) => m.isOwner)?.displayName).toBe('Family Creator')
    expect(
      members.filter((m) => m.displayName !== 'Family Creator').every((m) => m.isOwner === false),
    ).toBe(true)
  })

  test('lists members for a member caller too', async () => {
    const response = await app.request('/api/families/mine/members', {
      headers: { authorization: `Bearer ${memberToken}`, origin },
    })

    expect(response.status).toBe(200)
  })
})

describe('DELETE /api/families/mine/members/:id', () => {
  test('returns 401 without a token', async () => {
    const response = await app.request(`/api/families/mine/members/${noLoginMemberId}`, {
      method: 'DELETE',
      headers: { origin },
    })

    expect(response.status).toBe(401)
  })

  test('a member cannot remove a member', async () => {
    const response = await app.request(`/api/families/mine/members/${noLoginMemberId}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${memberToken}`, origin },
    })

    expect(response.status).toBe(403)
  })

  test('returns 404 for a member outside the family', async () => {
    const response = await app.request(`/api/families/mine/members/${randomUUID()}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${creatorToken}`, origin },
    })

    expect(response.status).toBe(404)
  })

  test('refuses to remove the last parent', async () => {
    const [creatorMember] = await db
      .select()
      .from(familyMembers)
      .where(and(eq(familyMembers.familyId, familyId), eq(familyMembers.userId, creatorUserId)))

    expect(creatorMember.role).toBe('parent')

    const response = await app.request(`/api/families/mine/members/${creatorMember.id}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${creatorToken}`, origin },
    })

    expect(response.status).toBe(409)
  })

  test('removes a member', async () => {
    const response = await app.request(`/api/families/mine/members/${noLoginMemberId}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${creatorToken}`, origin },
    })

    expect(response.status).toBe(200)

    const rows = await db.select().from(familyMembers).where(eq(familyMembers.familyId, familyId))

    expect(rows).toHaveLength(2)
    expect(rows.find((m) => m.displayName === 'Dika')).toBeUndefined()
  })

  test('refuses to remove the family owner even with a second parent', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({ displayName: 'Co Parent', role: 'parent' }),
    })

    expect(response.status).toBe(201)
    const coParentId = ((await response.json()) as { id: string }).id

    const [creatorMember] = await db
      .select()
      .from(familyMembers)
      .where(and(eq(familyMembers.familyId, familyId), eq(familyMembers.userId, creatorUserId)))

    const removeOwner = await app.request(`/api/families/mine/members/${creatorMember.id}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${creatorToken}`, origin },
    })

    expect(removeOwner.status).toBe(409)
    expect(((await removeOwner.json()) as { error: string }).error).toBe('family-owner')

    const removeCoParent = await app.request(`/api/families/mine/members/${coParentId}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${creatorToken}`, origin },
    })

    expect(removeCoParent.status).toBe(200)
  })
})

describe('POST /api/families/mine/members (existing accounts)', () => {
  test('attaches an existing user by email without a password', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({
        displayName: 'Existing Person',
        role: 'member',
        email: existingEmail,
      }),
    })

    expect(response.status).toBe(201)

    const member = (await response.json()) as { hasLogin: boolean }
    expect(member.hasLogin).toBe(true)
  })

  test('the attached user keeps their own password and sees the family', async () => {
    const response = await app.request('/api/families/mine/members', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${creatorToken}`,
        origin,
      },
      body: JSON.stringify({
        displayName: 'Other Person',
        role: 'member',
        email: otherEmail,
        password: 'ignored9999',
      }),
    })

    expect(response.status).toBe(201)

    const signIn = await app.request('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ email: otherEmail, password: 'password1' }),
    })

    expect(signIn.status).toBe(200)

    const mine = await app.request('/api/families/mine', {
      headers: { authorization: `Bearer ${signIn.headers.get('set-auth-token')}`, origin },
    })

    expect(mine.status).toBe(200)
    expect(((await mine.json()) as { id: string }).id).toBe(familyId)
  })
})
