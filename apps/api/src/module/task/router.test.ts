import { eq } from 'drizzle-orm'
import { db, families, familyMembers, reminders, user } from '@apeii/db'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { app } from '../../app'
import { addDays, weekdayOf } from '../family/service'
import { reminderTime } from '../reminder/service'
import { completeTaskByTitle, nextOccurrence } from './service'

const origin = 'http://localhost:5174'
const stamp = Date.now()
const emails = {
  a: `task-a-${stamp}@example.com`,
  member: `task-member-${stamp}@example.com`,
  b: `task-b-${stamp}@example.com`,
  none: `task-none-${stamp}@example.com`,
}
const tokens = { a: '', member: '', b: '', none: '' }
const familyIds: string[] = []
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
const day = (n: number) => addDays(today, n)

async function signUp(email: string): Promise<string> {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name: 'Task' }),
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

type Task = {
  id: string
  title: string
  assignee: string | null
  dueDate: string | null
  repeat: string
  repeatOn: string | number | null
  status: string
}

function add(token: string, body: unknown) {
  return call(token, '/api/tasks', 'POST', body)
}

async function list(token: string, query = ''): Promise<Task[]> {
  return (await (await call(token, `/api/tasks${query}`)).json()) as Task[]
}

beforeAll(async () => {
  for (const key of ['a', 'member', 'b', 'none'] as const) {
    tokens[key] = await signUp(emails[key])
  }

  for (const key of ['a', 'b'] as const) {
    const created = await call(tokens[key], '/api/families', 'POST', { name: `Task ${key}` })

    familyIds.push(((await created.json()) as { id: string }).id)
  }

  const invite = (body: unknown) => call(tokens.a, '/api/families/mine/members', 'POST', body)

  await invite({ displayName: 'Member', role: 'member', email: emails.member })
  await invite({ displayName: 'Dika', role: 'member' })
  await invite({ displayName: 'Budi Santoso', role: 'member' })
  await invite({ displayName: 'Budi Hartono', role: 'member' })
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
    expect((await app.request('/api/tasks', { headers: { origin } })).status).toBe(401)
    expect((await call(tokens.none, '/api/tasks')).status).toBe(404)
  })

  test('400 for invalid input', async () => {
    expect((await add(tokens.a, { title: '' })).status).toBe(400)
    expect((await add(tokens.a, { title: 'x', dueDate: 'soon' })).status).toBe(400)
    expect((await add(tokens.a, { title: 'x', repeat: 'weekly' })).status).toBe(400)
    expect((await add(tokens.a, { title: 'x', repeat: 'monthly' })).status).toBe(400)
    expect((await add(tokens.a, { title: 'x', repeat: 'monthly', monthDay: 32 })).status).toBe(400)
    expect((await call(tokens.a, '/api/tasks?status=maybe')).status).toBe(400)
    expect((await call(tokens.a, '/api/tasks/not-a-uuid/complete', 'POST')).status).toBe(400)
  })

  test('an unknown or ambiguous assignee is rejected and nothing is created', async () => {
    const unknown = await add(tokens.a, { title: 'Ghost task', assignee: 'Stranger' })
    const ambiguous = await add(tokens.a, { title: 'Ghost task', assignee: 'Budi' })

    expect(unknown.status).toBe(400)
    expect(await unknown.json()).toEqual({ error: 'unknown-assignee' })
    expect(ambiguous.status).toBe(400)
    expect(await ambiguous.json()).toEqual({ error: 'ambiguous-assignee' })
    expect((await list(tokens.a)).map((t) => t.title)).not.toContain('Ghost task')
  })
})

describe('tasks', () => {
  test('adds a one-off task for Dika with a due date and lists it', async () => {
    const created = await add(tokens.a, { title: 'Clean room', assignee: 'dika', dueDate: day(3) })

    expect(created.status).toBe(201)
    expect(await created.json()).toMatchObject({
      title: 'Clean room',
      assignee: 'Dika',
      dueDate: day(3),
      repeat: 'none',
      status: 'open',
    })
    expect((await list(tokens.a)).map((t) => t.title)).toContain('Clean room')
  })

  test('an exact name beats a partial one; the assignee defaults to the requester', async () => {
    const exact = (await (
      await add(tokens.a, { title: 'For Budi S', assignee: 'Budi Santoso' })
    ).json()) as Task
    const mine = (await (await add(tokens.member, { title: 'Mine' })).json()) as Task

    expect(exact.assignee).toBe('Budi Santoso')
    expect(mine.assignee).toBe('Member')
  })

  test('a weekly task starts at its next weekday; a task with no due date has none', async () => {
    const monday = (await (
      await add(tokens.a, {
        title: 'Take out the trash',
        assignee: 'Dika',
        repeat: 'weekly',
        weekday: 'monday',
      })
    ).json()) as Task
    const nextMonday = addDays(today, (1 - weekdayOf(today) + 7) % 7)
    const plain = (await (await add(tokens.a, { title: 'Someday' })).json()) as Task

    expect(monday).toMatchObject({ repeat: 'weekly', repeatOn: 'monday', dueDate: nextMonday })
    expect(plain.dueDate).toBeNull()
  })

  test('a monthly task on the 31st starts at the next 31st or the month end', async () => {
    const monthly = (await (
      await add(tokens.a, { title: 'Pay dues', repeat: 'monthly', monthDay: 31 })
    ).json()) as Task
    const [year, month] = today.split('-').map(Number)
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()

    expect(monthly.repeatOn).toBe(31)
    expect(monthly.dueDate?.startsWith(`${year}-${String(month).padStart(2, '0')}-`)).toBe(true)
    expect(monthly.dueDate?.endsWith(String(lastDay))).toBe(true)
  })

  test('lists open tasks soonest first, none-due last, and filters by assignee and range', async () => {
    const open = await list(tokens.a)
    const dates = open.map((t) => t.dueDate)

    expect(dates.filter((d) => d !== null)).toEqual([...dates.filter((d) => d !== null)].sort())
    expect(dates.lastIndexOf(null)).toBeGreaterThan(dates.length - 3)
    expect((await list(tokens.a, '?assignee=Dika')).every((t) => t.assignee === 'Dika')).toBe(true)
    expect((await list(tokens.a, `?from=${day(3)}&to=${day(3)}`)).map((t) => t.title)).toEqual([
      'Clean room',
    ])
    expect(await list(tokens.a, '?assignee=Stranger')).toEqual([])
  })

  test("another family never sees a family's tasks", async () => {
    expect(await list(tokens.b)).toEqual([])
  })

  test('a private task is hidden from other members', async () => {
    await add(tokens.a, { title: 'Surprise gift', visibility: 'private' })

    expect((await list(tokens.member)).map((t) => t.title)).not.toContain('Surprise gift')
    expect((await list(tokens.a)).map((t) => t.title)).toContain('Surprise gift')
  })

  test('completing marks it done once and moves it to the done list', async () => {
    const created = (await (await add(tokens.a, { title: 'Wash car' })).json()) as Task
    const done = await call(tokens.a, `/api/tasks/${created.id}/complete`, 'POST')

    expect(done.status).toBe(200)
    expect(((await done.json()) as Task).status).toBe('done')
    expect((await call(tokens.a, `/api/tasks/${created.id}/complete`, 'POST')).status).toBe(409)
    expect((await list(tokens.a)).map((t) => t.title)).not.toContain('Wash car')
    expect((await list(tokens.a, '?status=done')).map((t) => t.title)).toContain('Wash car')
  })

  test("another family cannot complete a family's task, and a private task is not completable by others", async () => {
    const created = (await (
      await add(tokens.a, { title: 'Hidden', visibility: 'private' })
    ).json()) as Task

    expect((await call(tokens.b, `/api/tasks/${created.id}/complete`, 'POST')).status).toBe(404)
    expect((await call(tokens.member, `/api/tasks/${created.id}/complete`, 'POST')).status).toBe(
      404,
    )
  })
})

describe('complete by title', () => {
  async function me() {
    const [row] = await db
      .select({ id: familyMembers.id })
      .from(familyMembers)
      .innerJoin(user, eq(user.id, familyMembers.userId))
      .where(eq(user.email, emails.a))

    return { familyId: familyIds[0], memberId: row.id }
  }

  test('several matches are returned to ask about; the assignee narrows to one', async () => {
    await add(tokens.a, { title: 'Buy milk', assignee: 'Dika' })
    await add(tokens.a, { title: 'Buy milk and eggs', assignee: 'Member' })

    const { familyId, memberId } = await me()
    const ambiguous = await completeTaskByTitle(familyId, memberId, 'milk')

    expect(ambiguous).toMatchObject({ ok: false, reason: 'ambiguous' })
    expect(
      ambiguous.ok === false && 'candidates' in ambiguous && ambiguous.candidates,
    ).toHaveLength(2)

    const narrowed = await completeTaskByTitle(familyId, memberId, 'milk', 'Member')

    expect(narrowed).toMatchObject({ ok: true, task: { title: 'Buy milk and eggs' } })
  })

  test('an exact title wins over partial matches, and no match changes nothing', async () => {
    await add(tokens.a, { title: 'Water plants' })
    await add(tokens.a, { title: 'Water plants on the balcony' })

    const { familyId, memberId } = await me()
    const exact = await completeTaskByTitle(familyId, memberId, 'water plants')

    expect(exact).toMatchObject({ ok: true, task: { title: 'Water plants' } })
    expect(await completeTaskByTitle(familyId, memberId, 'nothing like this')).toEqual({
      ok: false,
      reason: 'not-found',
    })
  })
})

describe('nextOccurrence', () => {
  test('steps one period on and lands after today', () => {
    expect(nextOccurrence('none', null, '2026-11-23', '2026-11-23')).toBeNull()
    expect(nextOccurrence('daily', null, '2026-11-23', '2026-11-23')).toBe('2026-11-24')
    expect(nextOccurrence('weekly', 1, '2026-11-23', '2026-11-23')).toBe('2026-11-30')
    // done early (Sunday for a Monday task): the following Monday, not the one tomorrow
    expect(nextOccurrence('weekly', 1, '2026-11-23', '2026-11-22')).toBe('2026-11-30')
    // done weeks late: skips the missed ones
    expect(nextOccurrence('weekly', 1, '2026-11-02', '2026-11-25')).toBe('2026-11-30')
    expect(nextOccurrence('daily', null, '2026-11-20', '2026-11-25')).toBe('2026-11-26')
    expect(nextOccurrence('monthly', 31, '2026-10-31', '2026-10-31')).toBe('2026-11-30')
    expect(nextOccurrence('monthly', 31, '2026-12-31', '2026-12-31')).toBe('2027-01-31')
  })
})

describe('reminders and recurrence', () => {
  async function remindersOf(taskId: string) {
    return db.select().from(reminders).where(eq(reminders.taskId, taskId))
  }

  test('a task with a due date gets one reminder at 08:00 that day; none without a date', async () => {
    const dated = (await (
      await add(tokens.a, { title: 'Pay fee', assignee: 'Dika', dueDate: day(4) })
    ).json()) as Task
    const undated = (await (await add(tokens.a, { title: 'Think about it' })).json()) as Task
    const rows = await remindersOf(dated.id)

    expect(rows).toHaveLength(1)
    expect(rows[0].fireAt.toISOString()).toBe(reminderTime(day(4), 'Asia/Jakarta').toISOString())
    expect(rows[0].text).toBe('Pay fee is due today')
    expect(await remindersOf(undated.id)).toHaveLength(0)
  })

  test("a weekly task: completing it cancels its reminder and creates next week's with a reminder", async () => {
    const monday = (await (
      await add(tokens.a, {
        title: 'Recycle',
        assignee: 'Dika',
        repeat: 'weekly',
        weekday: 'monday',
      })
    ).json()) as Task

    expect(await remindersOf(monday.id)).toHaveLength(1)

    const done = await call(tokens.a, `/api/tasks/${monday.id}/complete`, 'POST')
    const body = (await done.json()) as Task & { next: Task | null }

    expect(done.status).toBe(200)
    expect(body.next).toMatchObject({
      title: 'Recycle',
      assignee: 'Dika',
      repeat: 'weekly',
      repeatOn: 'monday',
      status: 'open',
      dueDate: addDays(monday.dueDate as string, 7),
    })
    expect((await remindersOf(monday.id)).every((r) => r.canceledAt !== null)).toBe(true)

    const nextRows = await remindersOf((body.next as Task).id)

    expect(nextRows).toHaveLength(1)
    expect(nextRows[0].canceledAt).toBeNull()
    expect(nextRows[0].fireAt.toISOString()).toBe(
      reminderTime(addDays(monday.dueDate as string, 7), 'Asia/Jakarta').toISOString(),
    )
    expect((await list(tokens.a)).filter((t) => t.title === 'Recycle')).toHaveLength(1)
  })

  test('completing a one-off task creates no next one', async () => {
    const once = (await (
      await add(tokens.a, { title: 'One time', dueDate: day(6) })
    ).json()) as Task
    const body = (await (
      await call(tokens.a, `/api/tasks/${once.id}/complete`, 'POST')
    ).json()) as Task & { next: Task | null }

    expect(body.next).toBeNull()
    expect((await remindersOf(once.id)).every((r) => r.canceledAt !== null)).toBe(true)
  })
})
