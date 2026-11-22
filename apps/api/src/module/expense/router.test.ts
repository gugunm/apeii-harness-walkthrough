import { eq } from 'drizzle-orm'
import { db, families, user } from '@apeii/db'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { app } from '../../app'

const origin = 'http://localhost:5174'
const stamp = Date.now()
const emails = {
  a: `exp-a-${stamp}@example.com`,
  member: `exp-member-${stamp}@example.com`,
  b: `exp-b-${stamp}@example.com`,
  none: `exp-none-${stamp}@example.com`,
}
const tokens = { a: '', member: '', b: '', none: '' }
const familyIds: string[] = []
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())

async function signUp(email: string): Promise<string> {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name: 'Expense' }),
  })

  return response.headers.get('set-auth-token') ?? ''
}

function call(token: string, path: string, method = 'GET', body?: unknown) {
  return app.request(path, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, origin },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

type Expense = {
  id: string
  amount: number
  spentOn: string
  category: string | null
  categoryCreated?: boolean
}
type Listing = { expenses: Expense[]; total: number }

async function list(token: string, query = ''): Promise<Listing> {
  return (await (await call(token, `/api/expenses${query}`)).json()) as Listing
}

beforeAll(async () => {
  for (const key of ['a', 'b', 'none'] as const) {
    tokens[key] = await signUp(emails[key])
  }

  tokens.member = await signUp(emails.member)

  for (const key of ['a', 'b'] as const) {
    const created = await call(tokens[key], '/api/families', 'POST', { name: `Expense ${key}` })

    familyIds.push(((await created.json()) as { id: string }).id)
  }

  await call(tokens.a, '/api/families/mine/members', 'POST', {
    displayName: 'Member',
    role: 'member',
    email: emails.member,
  })
})

afterAll(async () => {
  for (const id of familyIds) {
    await db.delete(families).where(eq(families.id, id))
  }

  for (const email of Object.values(emails)) {
    await db.delete(user).where(eq(user.email, email))
  }
})

describe('guard and validation', () => {
  test('401 without a token, 404 without a family', async () => {
    expect((await app.request('/api/expenses', { headers: { origin } })).status).toBe(401)
    expect((await call(tokens.none, '/api/expenses')).status).toBe(404)
  })

  test('400 for invalid input', async () => {
    expect((await call(tokens.a, '/api/expenses', 'POST', { amount: 0 })).status).toBe(400)
    expect((await call(tokens.a, '/api/expenses', 'POST', { amount: 1.5 })).status).toBe(400)
    expect(
      (await call(tokens.a, '/api/expenses', 'POST', { amount: 5, spentOn: 'tomorrow' })).status,
    ).toBe(400)
    expect((await call(tokens.a, '/api/expenses?from=2026-12-02&to=2026-12-01')).status).toBe(400)
  })
})

describe('expenses', () => {
  test('adds Rp85.000 groceries today and lists it; an unknown category is created once', async () => {
    const first = await call(tokens.a, '/api/expenses', 'POST', {
      amount: 85000,
      category: 'Groceries',
      note: 'Indomaret',
    })

    expect(first.status).toBe(201)
    expect(await first.json()).toMatchObject({
      amount: 85000,
      spentOn: today,
      category: 'Groceries',
      categoryCreated: true,
    })

    const second = (await (
      await call(tokens.a, '/api/expenses', 'POST', { amount: 15000, category: 'groceries' })
    ).json()) as Expense

    expect(second).toMatchObject({ category: 'Groceries', categoryCreated: false })

    const all = await list(tokens.a)

    expect(all.expenses.map((e) => e.amount)).toEqual([15000, 85000])
    expect(all.total).toBe(100000)
  })

  test('filters by date range and category', async () => {
    await call(tokens.a, '/api/expenses', 'POST', {
      amount: 40000,
      category: 'Transport',
      spentOn: '2026-01-10',
    })

    expect((await list(tokens.a, '?category=GROCERIES')).total).toBe(100000)
    expect((await list(tokens.a, '?from=2026-01-01&to=2026-01-31')).total).toBe(40000)
    expect((await list(tokens.a, `?from=${today}&category=Transport`)).expenses).toEqual([])
    expect((await list(tokens.a, '?category=Nope')).expenses).toEqual([])
  })

  test("another family never sees a family's expenses", async () => {
    expect(await list(tokens.b)).toEqual({ expenses: [], total: 0 })
  })

  test('a private expense is hidden from other members but not from its creator', async () => {
    const created = (await (
      await call(tokens.a, '/api/expenses', 'POST', {
        amount: 77000,
        category: 'Gift',
        visibility: 'private',
      })
    ).json()) as Expense

    const seenByMember = await list(tokens.member)
    const seenByCreator = await list(tokens.a)

    expect(seenByMember.expenses.find((e) => e.id === created.id)).toBeUndefined()
    expect(seenByMember.total).toBe(100000 + 40000)
    expect(seenByCreator.expenses.find((e) => e.id === created.id)).toBeDefined()
  })
})
