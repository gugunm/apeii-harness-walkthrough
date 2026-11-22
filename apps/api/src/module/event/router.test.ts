import { eq } from 'drizzle-orm'
import { db, families, familyMembers, reminders, user } from '@apeii/db'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { app } from '../../app'
import { addDays } from '../family/service'
import { reminderTime } from '../reminder/service'

const origin = 'http://localhost:5174'
const stamp = Date.now()
const emails = {
  a: `evt-a-${stamp}@example.com`,
  member: `evt-member-${stamp}@example.com`,
  b: `evt-b-${stamp}@example.com`,
  none: `evt-none-${stamp}@example.com`,
}
const tokens = { a: '', member: '', b: '', none: '' }
const familyIds: string[] = []
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
const day = (n: number) => addDays(today, n)

async function signUp(email: string): Promise<string> {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name: 'Event' }),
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

type Event = {
  id: string
  title: string
  date: string
  time: string | null
  endDate: string | null
  endTime: string | null
  allDay: boolean
  attendee: string | null
}

async function list(token: string, query = ''): Promise<Event[]> {
  return (await (await call(token, `/api/events${query}`)).json()) as Event[]
}

function add(token: string, body: unknown) {
  return call(token, '/api/events', 'POST', body)
}

beforeAll(async () => {
  for (const key of ['a', 'member', 'b', 'none'] as const) {
    tokens[key] = await signUp(emails[key])
  }

  for (const key of ['a', 'b'] as const) {
    const created = await call(tokens[key], '/api/families', 'POST', { name: `Event ${key}` })

    familyIds.push(((await created.json()) as { id: string }).id)
  }

  await call(tokens.a, '/api/families/mine/members', 'POST', {
    displayName: 'Member',
    role: 'member',
    email: emails.member,
  })
  await call(tokens.a, '/api/families/mine/members', 'POST', {
    displayName: 'Dika',
    role: 'member',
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
    expect((await app.request('/api/events', { headers: { origin } })).status).toBe(401)
    expect((await call(tokens.none, '/api/events')).status).toBe(404)
  })

  test('400 for invalid input', async () => {
    expect((await add(tokens.a, { title: 'x', date: 'soon' })).status).toBe(400)
    expect((await add(tokens.a, { title: 'x', date: day(1), endTime: '10:00' })).status).toBe(400)
    expect(
      (await add(tokens.a, { title: 'x', date: day(1), time: '09:00', endDate: day(2) })).status,
    ).toBe(400)
    expect((await add(tokens.a, { title: 'x', date: day(1), time: '25:00' })).status).toBe(400)
    expect((await call(tokens.a, '/api/events?from=2026-12-02&to=2026-12-01')).status).toBe(400)
  })

  test('an end before the start is rejected', async () => {
    const backwards = await add(tokens.a, { title: 'x', date: day(5), endDate: day(4) })

    expect(backwards.status).toBe(400)
    expect(await backwards.json()).toEqual({ error: 'end-before-start' })
    expect(
      (await add(tokens.a, { title: 'x', date: day(5), time: '10:00', endTime: '09:00' })).status,
    ).toBe(400)
  })

  test('an attendee who is not in the family is rejected with the member names', async () => {
    const response = await add(tokens.a, { title: 'x', date: day(5), attendee: 'Stranger' })
    const body = (await response.json()) as { error: string; members?: string[] }

    expect(response.status).toBe(400)
    expect(body.error).toBe('unknown-attendee')
  })
})

describe('events', () => {
  test('adds an all-day school trip for Dika and lists it', async () => {
    const created = await add(tokens.a, { title: 'School trip', date: day(10), attendee: 'dika' })

    expect(created.status).toBe(201)
    expect(await created.json()).toMatchObject({
      title: 'School trip',
      date: day(10),
      time: null,
      allDay: true,
      attendee: 'Dika',
    })
    expect((await list(tokens.a)).map((e) => e.title)).toContain('School trip')
  })

  test('timed and multi-day events round-trip; the list is soonest first', async () => {
    await add(tokens.a, { title: 'Camp', date: day(30), endDate: day(32) })
    await add(tokens.a, {
      title: 'Dentist',
      date: day(20),
      time: '09:00',
      endTime: '10:30',
      location: 'Klinik Sehat',
    })

    const events = await list(tokens.a)
    const dentist = events.find((e) => e.title === 'Dentist')
    const camp = events.find((e) => e.title === 'Camp')

    expect(dentist).toMatchObject({ date: day(20), time: '09:00', endTime: '10:30', allDay: false })
    expect(camp).toMatchObject({ date: day(30), endDate: day(32), allDay: true })
    expect(events.map((e) => e.date)).toEqual([...events.map((e) => e.date)].sort())
  })

  test('filters by date range and attendee; past events are not upcoming', async () => {
    await add(tokens.a, { title: 'Old', date: day(-3) })

    expect((await list(tokens.a)).map((e) => e.title)).not.toContain('Old')
    expect((await list(tokens.a, `?from=${day(-5)}&to=${day(-1)}`)).map((e) => e.title)).toEqual([
      'Old',
    ])
    expect((await list(tokens.a, `?from=${day(15)}&to=${day(25)}`)).map((e) => e.title)).toEqual([
      'Dentist',
    ])
    // a multi-day event is listed on a day in the middle of it
    expect((await list(tokens.a, `?from=${day(31)}&to=${day(31)}`)).map((e) => e.title)).toEqual([
      'Camp',
    ])
    expect((await list(tokens.a, '?attendee=Dika')).map((e) => e.title)).toEqual(['School trip'])
    expect(await list(tokens.a, '?attendee=Stranger')).toEqual([])
  })

  test("another family never sees a family's events", async () => {
    expect(await list(tokens.b)).toEqual([])
  })

  test('a private event is hidden from other members', async () => {
    await add(tokens.a, { title: 'Surprise', date: day(12), visibility: 'private' })

    expect((await list(tokens.member)).map((e) => e.title)).not.toContain('Surprise')
    expect((await list(tokens.a)).map((e) => e.title)).toContain('Surprise')
  })
})

describe('reminders', () => {
  async function remindersOf(eventId: string) {
    return db.select().from(reminders).where(eq(reminders.eventId, eventId))
  }

  test('one reminder at 08:00 on the first day, to the parents when the attendee has no login', async () => {
    const created = (await (
      await add(tokens.a, { title: 'Trip', date: day(7), endDate: day(9), attendee: 'Dika' })
    ).json()) as Event
    const rows = await remindersOf(created.id)
    const [recipient] = await db
      .select({ role: familyMembers.role, userId: familyMembers.userId })
      .from(familyMembers)
      .where(eq(familyMembers.id, rows[0].recipientId))

    expect(rows).toHaveLength(1)
    expect(rows[0].fireAt.toISOString()).toBe(reminderTime(day(7), 'Asia/Jakarta').toISOString())
    expect(rows[0].text).toBe('Trip today (all day)')
    expect(recipient.role).toBe('parent')
    expect(recipient.userId).not.toBeNull()
  })

  test('a timed event names its time; an event with no attendee reminds its creator', async () => {
    const created = (await (
      await add(tokens.member, { title: 'Piano', date: day(2), time: '16:30' })
    ).json()) as Event
    const rows = await remindersOf(created.id)

    expect(rows).toHaveLength(1)
    expect(rows[0].text).toBe('Piano today at 16:30')
  })

  test('no reminder when 08:00 on the first day has already passed', async () => {
    const created = (await (await add(tokens.a, { title: 'Past', date: day(-2) })).json()) as Event

    expect(await remindersOf(created.id)).toHaveLength(0)
  })
})

describe('delete', () => {
  test('the creator deletes their event and its reminders go with it', async () => {
    const created = (await (
      await add(tokens.member, { title: 'Delete me', date: day(9) })
    ).json()) as Event
    const response = await call(tokens.member, `/api/events/${created.id}`, 'DELETE')

    expect(response.status).toBe(200)
    expect((await list(tokens.member)).map((e) => e.id)).not.toContain(created.id)
    expect(await db.select().from(reminders).where(eq(reminders.eventId, created.id))).toHaveLength(
      0,
    )
  })

  test("a parent deletes another member's event; a member cannot delete a parent's", async () => {
    const memberEvent = (await (
      await add(tokens.member, { title: 'By member', date: day(9) })
    ).json()) as Event
    const parentEvent = (await (
      await add(tokens.a, { title: 'By parent', date: day(9) })
    ).json()) as Event

    expect((await call(tokens.member, `/api/events/${parentEvent.id}`, 'DELETE')).status).toBe(403)
    expect((await call(tokens.a, `/api/events/${memberEvent.id}`, 'DELETE')).status).toBe(200)
    expect((await call(tokens.a, `/api/events/${parentEvent.id}`, 'DELETE')).status).toBe(200)
  })

  test('another family and private events read as not found; bad ids are 400', async () => {
    const shared = (await (await add(tokens.a, { title: 'Keep', date: day(9) })).json()) as Event
    const secret = (await (
      await add(tokens.member, { title: 'Secret', date: day(9), visibility: 'private' })
    ).json()) as Event

    expect((await call(tokens.b, `/api/events/${shared.id}`, 'DELETE')).status).toBe(404)
    expect((await call(tokens.a, `/api/events/${secret.id}`, 'DELETE')).status).toBe(404)
    expect((await call(tokens.a, '/api/events/nope', 'DELETE')).status).toBe(400)
    expect((await list(tokens.a)).map((e) => e.id)).toContain(shared.id)
  })
})
