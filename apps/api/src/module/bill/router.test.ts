import { eq } from 'drizzle-orm'
import { db, families, user } from '@apeii/db'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { app } from '../../app'
import { dueDateFor } from './service'

const origin = 'http://localhost:5174'
const password = 'password1'
const stamp = Date.now()
const emails = {
  a: `bill-a-${stamp}@example.com`,
  b: `bill-b-${stamp}@example.com`,
  member: `bill-member-${stamp}@example.com`,
  noFamily: `bill-none-${stamp}@example.com`,
}

const tokens = { a: '', b: '', member: '', noFamily: '' }
const familyIds: string[] = []

async function signUp(email: string, name: string): Promise<string> {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password, name }),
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

async function createFamily(token: string, name: string) {
  const response = await call(token, '/api/families', 'POST', { name })

  familyIds.push(((await response.json()) as { id: string }).id)
}

type Bill = { id: string; name: string; dueDate: string; paid: boolean; paidAt: string | null }

beforeAll(async () => {
  tokens.a = await signUp(emails.a, 'Bill A')
  tokens.b = await signUp(emails.b, 'Bill B')
  tokens.member = await signUp(emails.member, 'Bill Member')
  tokens.noFamily = await signUp(emails.noFamily, 'Bill None')
  await createFamily(tokens.a, 'Bill Family A')
  await createFamily(tokens.b, 'Bill Family B')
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

describe('dueDateFor', () => {
  test('clamps to the last day of a short month', () => {
    expect(dueDateFor(2026, 11, 31)).toBe('2026-11-30')
    expect(dueDateFor(2026, 2, 31)).toBe('2026-02-28')
    expect(dueDateFor(2028, 2, 31)).toBe('2028-02-29')
    expect(dueDateFor(2026, 12, 31)).toBe('2026-12-31')
  })
})

describe('guard and validation', () => {
  test('401 without a token', async () => {
    const response = await app.request('/api/bills', { headers: { origin } })

    expect(response.status).toBe(401)
  })

  test('404 for a user without a family', async () => {
    expect((await call(tokens.noFamily, '/api/bills')).status).toBe(404)
  })

  test('400 for invalid input', async () => {
    const monthlyNoDay = { name: 'x', amount: 1000, repeat: 'monthly' }
    const badAmount = { name: 'x', amount: -5, repeat: 'once', dueDate: '2026-12-01' }

    expect((await call(tokens.a, '/api/bills', 'POST', monthlyNoDay)).status).toBe(400)
    expect((await call(tokens.a, '/api/bills', 'POST', badAmount)).status).toBe(400)
    expect((await call(tokens.a, '/api/bills/not-a-uuid/pay', 'POST', {})).status).toBe(400)
  })
})

describe('bills', () => {
  test('monthly bill on the 31st: list shows the clamped due date, pay marks it paid', async () => {
    const created = await call(tokens.a, '/api/bills', 'POST', {
      name: 'Internet',
      amount: 350000,
      repeat: 'monthly',
      dueDay: 31,
    })

    expect(created.status).toBe(201)

    const bill = (await created.json()) as Bill
    const [year, month] = bill.dueDate.split('-').map(Number)

    expect(bill.dueDate).toBe(dueDateFor(year, month, 31))
    expect(bill.paid).toBe(false)

    const before = (await (await call(tokens.a, '/api/bills')).json()) as Bill[]

    expect(before.find((b) => b.id === bill.id)).toMatchObject({
      dueDate: bill.dueDate,
      paid: false,
    })

    const paid = await call(tokens.a, `/api/bills/${bill.id}/pay`, 'POST', {})

    expect(paid.status).toBe(200)
    expect(((await paid.json()) as Bill).paid).toBe(true)

    const after = (await (await call(tokens.a, '/api/bills')).json()) as Bill[]

    expect(after.find((b) => b.id === bill.id)?.paid).toBe(true)
    expect((await call(tokens.a, `/api/bills/${bill.id}/pay`, 'POST', {})).status).toBe(409)
  })

  test("another family never sees or pays a family's bill", async () => {
    const created = await call(tokens.a, '/api/bills', 'POST', {
      name: 'Electricity',
      amount: 500000,
      repeat: 'once',
      dueDate: '2030-01-15',
    })
    const bill = (await created.json()) as Bill

    const other = (await (await call(tokens.b, '/api/bills')).json()) as Bill[]

    expect(other).toEqual([])
    expect((await call(tokens.b, `/api/bills/${bill.id}/pay`, 'POST', {})).status).toBe(404)
  })

  test('a private bill is hidden from other members of the family', async () => {
    const created = await call(tokens.a, '/api/bills', 'POST', {
      name: 'Secret',
      amount: 1000,
      repeat: 'once',
      dueDate: '2030-01-15',
      visibility: 'private',
    })
    const bill = (await created.json()) as Bill

    const seen = (await (await call(tokens.member, '/api/bills')).json()) as Bill[]

    expect(seen.find((b) => b.id === bill.id)).toBeUndefined()
    expect((await call(tokens.member, `/api/bills/${bill.id}/pay`, 'POST', {})).status).toBe(404)
  })
})
