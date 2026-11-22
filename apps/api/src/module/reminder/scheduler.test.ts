import { eq } from 'drizzle-orm'
import { db, families, familyMembers, reminders, user } from '@apeii/db'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { app } from '../../app'
import { sendDueReminders } from './scheduler'

const origin = 'http://localhost:5174'
const email = `scheduler-${Date.now()}@example.com`
let familyId = ''
let memberId = ''
const ids: string[] = []

beforeAll(async () => {
  const signUp = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name: 'Scheduler' }),
  })
  const token = signUp.headers.get('set-auth-token') ?? ''
  const created = await app.request('/api/families', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, origin },
    body: JSON.stringify({ name: 'Scheduler Family' }),
  })

  familyId = ((await created.json()) as { id: string }).id

  const [member] = await db
    .select({ id: familyMembers.id })
    .from(familyMembers)
    .where(eq(familyMembers.familyId, familyId))

  memberId = member.id
})

afterAll(async () => {
  await db.delete(families).where(eq(families.id, familyId))
  await db.delete(user).where(eq(user.email, email))
})

async function seed(fireAt: Date, canceledAt?: Date) {
  const [row] = await db
    .insert(reminders)
    .values({ familyId, text: 'x', fireAt, recipientId: memberId, createdBy: memberId, canceledAt })
    .returning({ id: reminders.id })

  ids.push(row.id)

  return row.id
}

test('a due reminder is sent once; future and canceled ones are not', async () => {
  const now = new Date()
  const dueId = await seed(new Date(now.getTime() - 60_000))
  const futureId = await seed(new Date(now.getTime() + 3_600_000))
  const canceledId = await seed(new Date(now.getTime() - 60_000), now)

  const first = (await sendDueReminders(now)).map((r) => r.id)

  expect(first).toContain(dueId)
  expect(first).not.toContain(futureId)
  expect(first).not.toContain(canceledId)

  const second = (await sendDueReminders(now)).map((r) => r.id)

  expect(second).not.toContain(dueId)
})
