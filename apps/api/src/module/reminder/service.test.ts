import { eq, sql } from 'drizzle-orm'
import { db, families, familyMembers, reminders, user } from '@apeii/db'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { app } from '../../app'
import { addDays } from '../family/service'
import { addReminder, listReminders, reminderTime } from './service'

const origin = 'http://localhost:5174'
const stamp = Date.now()
const emails = {
  a: `rem-a-${stamp}@example.com`,
  member: `rem-m-${stamp}@example.com`,
  b: `rem-b-${stamp}@example.com`,
}
const tokens = { a: '', member: '', b: '' }
const familyIds: string[] = []
const ids = { a: '', member: '', b: '' }
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
const tomorrow = addDays(today, 1)

async function signUp(email: string): Promise<string> {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name: 'Rem' }),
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

async function memberIdOf(email: string) {
  const [row] = await db
    .select({ id: familyMembers.id })
    .from(familyMembers)
    .innerJoin(user, eq(user.id, familyMembers.userId))
    .where(eq(user.email, email))

  return row.id
}

beforeAll(async () => {
  for (const key of ['a', 'member', 'b'] as const) {
    tokens[key] = await signUp(emails[key])
  }

  for (const key of ['a', 'b'] as const) {
    const created = await call(tokens[key], '/api/families', 'POST', { name: `Rem ${key}` })

    familyIds.push(((await created.json()) as { id: string }).id)
  }

  const invite = (body: unknown) => call(tokens.a, '/api/families/mine/members', 'POST', body)

  await invite({ displayName: 'Member', role: 'member', email: emails.member })
  await invite({ displayName: 'Dika', role: 'member' })

  ids.a = await memberIdOf(emails.a)
  ids.member = await memberIdOf(emails.member)
  ids.b = await memberIdOf(emails.b)
})

afterAll(async () => {
  for (const id of familyIds) {
    await db.delete(families).where(eq(families.id, id))
  }

  for (const email of Object.values(emails)) {
    await db.delete(user).where(eq(user.email, email))
  }
})

describe('addReminder', () => {
  test('sets a reminder at a time for the requester', async () => {
    const result = await addReminder(familyIds[0], ids.a, {
      text: 'Call the dentist',
      date: tomorrow,
      time: '10:00',
    })

    expect(result).toMatchObject({
      ok: true,
      reminder: { text: 'Call the dentist', date: tomorrow, time: '10:00', recipients: ['Rem'] },
    })

    const rows = await db.select().from(reminders).where(eq(reminders.recipientId, ids.a))

    expect(rows.map((r) => r.fireAt.toISOString())).toContain(
      new Date(`${tomorrow}T03:00:00Z`).toISOString(),
    )
  })

  test('uses 08:00 when no time is given', async () => {
    const result = await addReminder(familyIds[0], ids.a, { text: 'Morning one', date: tomorrow })

    expect(result).toMatchObject({ ok: true, reminder: { time: '08:00' } })
    expect(reminderTime(tomorrow, 'Asia/Jakarta').toISOString()).toBe(`${tomorrow}T01:00:00.000Z`)
  })

  test('rejects a time in the past and creates nothing', async () => {
    const before = await db.select().from(reminders).where(eq(reminders.familyId, familyIds[0]))
    const result = await addReminder(familyIds[0], ids.a, {
      text: 'Too late',
      date: addDays(today, -1),
      time: '10:00',
    })
    const after = await db.select().from(reminders).where(eq(reminders.familyId, familyIds[0]))

    expect(result).toEqual({ ok: false, reason: 'in-past' })
    expect(after).toHaveLength(before.length)
  })

  test('a recipient with no login sends the reminder to the parents; unknown ones are rejected', async () => {
    const forDika = await addReminder(familyIds[0], ids.a, {
      text: 'Take vitamin',
      date: tomorrow,
      recipient: 'Dika',
    })

    expect(forDika).toMatchObject({ ok: true, reminder: { recipients: ['Rem'] } })
    expect(
      await addReminder(familyIds[0], ids.a, { text: 'x', date: tomorrow, recipient: 'Stranger' }),
    ).toMatchObject({ ok: false, reason: 'unknown-recipient' })
  })
})

describe('listReminders', () => {
  test('lists upcoming reminders soonest first, grouped by reminder', async () => {
    await addReminder(familyIds[0], ids.a, {
      text: 'Late one',
      date: addDays(today, 5),
      time: '20:00',
    })

    const upcoming = await listReminders(familyIds[0], ids.a, { history: false })
    const times = upcoming.map((r) => `${r.date} ${r.time}`)

    expect(upcoming.map((r) => r.text)).toEqual(
      expect.arrayContaining(['Call the dentist', 'Late one']),
    )
    expect(times).toEqual([...times].sort())
    expect(upcoming.filter((r) => r.text === 'Take vitamin')).toHaveLength(1)
  })

  test("never lists another family's reminders", async () => {
    expect(await listReminders(familyIds[1], ids.b, { history: false })).toEqual([])
  })

  test('history lists what already fired, not the upcoming ones', async () => {
    const [sent] = await db
      .insert(reminders)
      .values({
        familyId: familyIds[0],
        text: 'Already sent',
        fireAt: new Date(Date.now() - 3_600_000),
        sentAt: new Date(Date.now() - 3_500_000),
        recipientId: ids.a,
        createdBy: ids.a,
      })
      .returning()

    const history = await listReminders(familyIds[0], ids.a, { history: true })
    const upcoming = await listReminders(familyIds[0], ids.a, { history: false })

    expect(history.map((r) => r.text)).toContain('Already sent')
    expect(upcoming.map((r) => r.text)).not.toContain('Already sent')
    expect(sent.id).toBeDefined()
  })

  test("a reminder of someone else's private bill is left out", async () => {
    await call(tokens.member, '/api/bills', 'POST', {
      name: 'Secret bill',
      amount: 1000,
      repeat: 'once',
      dueDate: addDays(today, 10),
      visibility: 'private',
    })

    const seenByA = await listReminders(familyIds[0], ids.a, { history: false })
    const seenByMember = await listReminders(familyIds[0], ids.member, { history: false })

    expect(seenByA.some((r) => r.text.includes('Secret bill'))).toBe(false)
    expect(seenByMember.some((r) => r.text.includes('Secret bill'))).toBe(true)
  })
})

describe('reminder routes', () => {
  type Row = { id: string; text: string; source: string | null; sourceId: string | null }

  async function upcoming(token: string) {
    return (await (await call(token, '/api/reminders')).json()) as Row[]
  }

  async function plain(token: string, text: string) {
    const rows = await upcoming(token)

    return rows.find((r) => r.text === text)
  }

  test('lists upcoming reminders with the source id of an event; other families see none', async () => {
    const event = (await (
      await call(tokens.a, '/api/events', 'POST', { title: 'Piano', date: addDays(today, 3) })
    ).json()) as { id: string }
    const rows = await upcoming(tokens.a)

    expect(rows.find((r) => r.sourceId === event.id)).toMatchObject({ source: 'event' })
    expect(await upcoming(tokens.b)).toEqual([])
  })

  test('the creator cancels a plain reminder for every recipient; a member cannot cancel a parent’s', async () => {
    await addReminder(familyIds[0], ids.a, { text: 'Cancel me', date: tomorrow, recipient: 'Dika' })
    await addReminder(familyIds[0], ids.a, { text: 'Parent only', date: tomorrow })

    const mine = await plain(tokens.a, 'Cancel me')
    const parents = await plain(tokens.a, 'Parent only')

    expect((await call(tokens.member, `/api/reminders/${parents?.id}`, 'DELETE')).status).toBe(403)
    expect((await call(tokens.a, `/api/reminders/${mine?.id}`, 'DELETE')).status).toBe(200)
    expect(await plain(tokens.a, 'Cancel me')).toBeUndefined()
    expect(await plain(tokens.a, 'Parent only')).toBeDefined()
  })

  test('cancels a reminder whose time has microseconds, as rows inserted by SQL have', async () => {
    const [row] = await db
      .insert(reminders)
      .values({
        familyId: familyIds[0],
        text: 'Micro',
        fireAt: sql`now() + interval '1 day'`,
        recipientId: ids.a,
        createdBy: ids.a,
      })
      .returning({ id: reminders.id })

    expect((await call(tokens.a, `/api/reminders/${row.id}`, 'DELETE')).status).toBe(200)
    expect(await plain(tokens.a, 'Micro')).toBeUndefined()

    const [after] = await db.select().from(reminders).where(eq(reminders.id, row.id))

    expect(after.canceledAt).not.toBeNull()
  })

  test('an item reminder cannot be canceled on its own; unknown, other-family and bad ids fail', async () => {
    const item = (await upcoming(tokens.a)).find((r) => r.source === 'event')
    const own = await plain(tokens.a, 'Parent only')

    expect((await call(tokens.a, `/api/reminders/${item?.id}`, 'DELETE')).status).toBe(409)
    expect((await call(tokens.b, `/api/reminders/${own?.id}`, 'DELETE')).status).toBe(404)
    expect((await call(tokens.a, '/api/reminders/nope', 'DELETE')).status).toBe(400)
  })
})
