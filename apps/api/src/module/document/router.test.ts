import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { eq } from 'drizzle-orm'
import {
  bills,
  db,
  documents,
  events,
  families,
  familyMembers,
  reminders,
  tasks,
  user,
} from '@apeii/db'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { app } from '../../app'
import { addDays, dayIn } from '../family/service'
import { embed } from '../knowledge/embed'
import { deletePoints } from '../knowledge/qdrant'
import { indexDocument, searchKnowledge } from '../knowledge/service'

// Retry starts the intake steps; they have their own test.
vi.mock('./intake', () => ({ processDocument: vi.fn() }))

const origin = 'http://localhost:5174'
const stamp = Date.now()
const emails = {
  a: `appr-a-${stamp}@example.com`,
  member: `appr-m-${stamp}@example.com`,
  b: `appr-b-${stamp}@example.com`,
}
const tokens = { a: '', member: '', b: '' }
const ids = { a: '', member: '', b: '' }
const familyIds: string[] = []
let uploadRoot = ''
const soon = (days: number) => addDays(dayIn('Asia/Jakarta', new Date()), days)

const proposal = {
  items: [
    { kind: 'event', title: 'Study tour', date: soon(30) },
    { kind: 'task', title: 'Bayar study tour', amount: 150000, deadline: soon(25) },
  ],
}

async function signUp(email: string) {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name: 'Appr' }),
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

/** A document the intake left waiting for a parent, uploaded by the member. */
async function pending(): Promise<string> {
  const [row] = await db
    .insert(documents)
    .values({
      familyId: familyIds[0],
      docType: 'school',
      title: 'Surat study tour',
      status: 'needs_approval',
      proposal,
      createdBy: ids.member,
    })
    .returning({ id: documents.id })

  return row.id
}

const reviewed = () => [
  { kind: 'event', title: 'Study tour', date: soon(30), assigneeId: ids.member },
  { kind: 'task', title: 'Bayar study tour', date: soon(25), amount: 150000 },
  { kind: 'bill', title: 'Seragam', date: soon(20), amount: 200000 },
]

async function recordsOf(documentId: string) {
  const [t, e, b] = await Promise.all([
    db.select().from(tasks).where(eq(tasks.documentId, documentId)),
    db.select().from(events).where(eq(events.documentId, documentId)),
    db.select().from(bills).where(eq(bills.documentId, documentId)),
  ])

  return { tasks: t, events: e, bills: b }
}

beforeAll(async () => {
  uploadRoot = await mkdtemp(path.join(tmpdir(), 'kinora-docs-'))
  process.env.UPLOAD_DIR = uploadRoot
  for (const key of ['a', 'member', 'b'] as const) tokens[key] = await signUp(emails[key])

  for (const key of ['a', 'b'] as const) {
    const created = await call(tokens[key], '/api/families', 'POST', { name: `Approve ${key}` })

    familyIds.push(((await created.json()) as { id: string }).id)
  }

  await call(tokens.a, '/api/families/mine/members', 'POST', {
    displayName: 'Dika',
    role: 'member',
    email: emails.member,
  })

  for (const key of ['a', 'member', 'b'] as const) ids[key] = await memberIdOf(emails[key])

  await embed(['warm up'], 'query')
}, 300_000)

afterAll(async () => {
  for (const id of familyIds) {
    await deletePoints({ must: [{ key: 'family_id', match: { value: id } }] })
  }

  await rm(uploadRoot, { recursive: true, force: true })
  delete process.env.UPLOAD_DIR
  for (const id of familyIds) await db.delete(families).where(eq(families.id, id))

  for (const email of Object.values(emails)) await db.delete(user).where(eq(user.email, email))
})

describe('approval gate (M9.4)', () => {
  test('any member sees the proposal; only a parent may approve or reject', async () => {
    const id = await pending()
    const seen = await call(tokens.member, `/api/documents/${id}`)

    expect(seen.status).toBe(200)
    expect(await seen.json()).toMatchObject({
      status: 'needs_approval',
      proposal,
      uploader: 'Dika',
    })
    expect(
      (await call(tokens.member, `/api/documents/${id}/approve`, 'POST', { items: reviewed() }))
        .status,
    ).toBe(403)
    expect((await call(tokens.member, `/api/documents/${id}/reject`, 'POST')).status).toBe(403)
  })

  test('a parent approves: one linked record per item, with reminders; approving twice adds nothing', async () => {
    const id = await pending()
    const response = await call(tokens.a, `/api/documents/${id}/approve`, 'POST', {
      items: reviewed(),
    })

    expect(response.status).toBe(200)
    expect(((await response.json()) as { created: unknown[] }).created).toHaveLength(3)

    const records = await recordsOf(id)

    expect(records.events).toMatchObject([{ title: 'Study tour', assigneeId: ids.member }])
    expect(records.tasks).toMatchObject([
      { title: 'Bayar study tour (Rp150.000)', dueDate: soon(25), assigneeId: ids.a },
    ])
    expect(records.bills).toMatchObject([{ name: 'Seragam', amount: 200000, dueDate: soon(20) }])

    const [eventReminders, taskReminders, billReminders] = await Promise.all([
      db.select().from(reminders).where(eq(reminders.eventId, records.events[0].id)),
      db.select().from(reminders).where(eq(reminders.taskId, records.tasks[0].id)),
      db.select().from(reminders).where(eq(reminders.billId, records.bills[0].id)),
    ])

    expect(eventReminders).toHaveLength(1)
    expect(taskReminders).toHaveLength(1)
    // Bills: 3 days before and on the due day (S-21).
    expect(billReminders.length).toBeGreaterThanOrEqual(2)

    const after = await call(tokens.a, `/api/documents/${id}`)

    expect(await after.json()).toMatchObject({ status: 'saved', proposal: null })

    const again = await call(tokens.a, `/api/documents/${id}/approve`, 'POST', {
      items: reviewed(),
    })

    expect(again.status).toBe(409)
    expect(await recordsOf(id)).toEqual(records)
  })

  test('a double tap creates the records once', async () => {
    const id = await pending()
    const responses = await Promise.all(
      [1, 2].map(() =>
        call(tokens.a, `/api/documents/${id}/approve`, 'POST', { items: reviewed() }),
      ),
    )

    expect(responses.map((r) => r.status).sort()).toEqual([200, 409])

    const records = await recordsOf(id)

    expect([records.tasks.length, records.events.length, records.bills.length]).toEqual([1, 1, 1])
  })

  test('reject all creates nothing and keeps the document as saved', async () => {
    const id = await pending()

    expect((await call(tokens.a, `/api/documents/${id}/reject`, 'POST')).status).toBe(204)
    expect((await call(tokens.a, `/api/documents/${id}/reject`, 'POST')).status).toBe(409)
    expect(await recordsOf(id)).toEqual({ tasks: [], events: [], bills: [] })

    const [row] = await db.select().from(documents).where(eq(documents.id, id))

    expect(row).toMatchObject({ status: 'saved', proposal: null })
  })

  test('another family cannot see or approve it; bad items and assignees are refused', async () => {
    const id = await pending()

    expect((await call(tokens.b, `/api/documents/${id}`)).status).toBe(404)
    expect(
      (await call(tokens.b, `/api/documents/${id}/approve`, 'POST', { items: reviewed() })).status,
    ).toBe(404)

    const outsider = await call(tokens.a, `/api/documents/${id}/approve`, 'POST', {
      items: [{ kind: 'task', title: 'X', assigneeId: ids.b }],
    })

    expect(outsider.status).toBe(400)
    expect(await outsider.json()).toMatchObject({ error: 'unknown-assignee', index: 0 })

    for (const items of [
      [],
      [{ kind: 'event', title: 'No date' }],
      [{ kind: 'bill', title: 'No amount', date: soon(5) }],
    ]) {
      expect((await call(tokens.a, `/api/documents/${id}/approve`, 'POST', { items })).status).toBe(
        400,
      )
    }

    expect(await recordsOf(id)).toEqual({ tasks: [], events: [], bills: [] })

    const [row] = await db.select().from(documents).where(eq(documents.id, id))

    expect(row.status).toBe('needs_approval')
  })
})

/** A saved, searchable document with a photo on disk, uploaded by `memberId`. */
async function savedDocument(
  memberId: string,
  title: string,
  text: string,
  options: { visibility?: string; status?: string } = {},
) {
  const [row] = await db
    .insert(documents)
    .values({
      familyId: familyIds[0],
      docType: 'school',
      title,
      text,
      status: options.status ?? 'saved',
      visibility: options.visibility ?? 'shared',
      createdBy: memberId,
    })
    .returning()
  const filePath = `${familyIds[0]}/${row.id}.jpg`

  await mkdir(path.join(uploadRoot, familyIds[0]), { recursive: true })
  await writeFile(path.join(uploadRoot, filePath), new Uint8Array([0xff, 0xd8, 0xff]))
  await db
    .update(documents)
    .set({ filePath, mimeType: 'image/jpeg' })
    .where(eq(documents.id, row.id))
  await indexDocument({
    id: row.id,
    familyId: familyIds[0],
    createdBy: memberId,
    visibility: row.visibility,
    docType: 'school',
    title,
    date: soon(0),
    text,
  })

  return { id: row.id, filePath }
}

describe('documents screens (M9.5)', () => {
  test("the list shows shared documents and a member's own private ones, never another family's", async () => {
    const shared = await savedDocument(
      ids.a,
      'Jadwal ujian',
      'Ujian akhir semester mulai 8 Desember.',
    )
    const secret = await savedDocument(ids.a, 'Catatan pribadi', 'Kado untuk Dika.', {
      visibility: 'private',
    })
    const titles = async (token: string) =>
      ((await (await call(token, '/api/documents')).json()) as { id: string }[]).map((d) => d.id)

    expect(await titles(tokens.a)).toEqual(expect.arrayContaining([shared.id, secret.id]))
    expect(await titles(tokens.member)).toContain(shared.id)
    expect(await titles(tokens.member)).not.toContain(secret.id)
    expect((await call(tokens.member, `/api/documents/${secret.id}`)).status).toBe(404)
    expect(await titles(tokens.b)).toEqual([])
  })

  test('the detail shows the read text and the records made from it; the photo is served', async () => {
    const id = await pending()

    await call(tokens.a, `/api/documents/${id}/approve`, 'POST', { items: reviewed() })

    const detail = (await (await call(tokens.member, `/api/documents/${id}`)).json()) as {
      created: { kind: string; title: string }[]
    }

    expect(detail.created).toEqual(
      expect.arrayContaining([
        { kind: 'event', title: 'Study tour' },
        { kind: 'task', title: 'Bayar study tour (Rp150.000)' },
        { kind: 'bill', title: 'Seragam' },
      ]),
    )

    const photo = await savedDocument(ids.member, 'Foto surat', 'Rapat orang tua 3 Desember.')
    const file = await call(tokens.member, `/api/documents/${photo.id}/file`)

    expect(file.status).toBe(200)
    expect(file.headers.get('content-type')).toBe('image/jpeg')
    expect((await call(tokens.b, `/api/documents/${photo.id}/file`)).status).toBe(404)
  })

  test('a parent deletes a document: chat no longer finds it, made records stay unlinked', async () => {
    const doc = await savedDocument(
      ids.member,
      'Surat les piano',
      'Les piano pindah ke hari Kamis pukul 16.00.',
    )
    const question = { query: 'Kapan les piano?' }
    const sources = async () =>
      (await searchKnowledge(familyIds[0], ids.a, question)).map((hit) => hit.source)

    expect(await sources()).toContain('Surat les piano')

    const [task] = await db
      .insert(tasks)
      .values({
        familyId: familyIds[0],
        title: 'Antar les piano',
        createdBy: ids.a,
        documentId: doc.id,
      })
      .returning()

    expect((await call(tokens.member, `/api/documents/${doc.id}`, 'DELETE')).status).toBe(403)
    expect((await call(tokens.b, `/api/documents/${doc.id}`, 'DELETE')).status).toBe(404)
    expect((await call(tokens.a, `/api/documents/${doc.id}`, 'DELETE')).status).toBe(204)

    expect(await sources()).not.toContain('Surat les piano')
    expect(await db.select().from(documents).where(eq(documents.id, doc.id))).toEqual([])
    expect(existsSync(path.join(uploadRoot, doc.filePath))).toBe(false)

    const [kept] = await db.select().from(tasks).where(eq(tasks.id, task.id))

    expect(kept).toMatchObject({ title: 'Antar les piano', documentId: null })
    expect((await call(tokens.a, `/api/documents/${doc.id}`, 'DELETE')).status).toBe(404)
  })

  test('a failed document can be retried; a saved one cannot', async () => {
    const failed = await savedDocument(ids.member, 'Foto buram', 'x', { status: 'failed' })

    await db.update(documents).set({ failedStep: 'read' }).where(eq(documents.id, failed.id))

    expect((await call(tokens.member, `/api/documents/${failed.id}/retry`, 'POST')).status).toBe(
      202,
    )

    const [row] = await db.select().from(documents).where(eq(documents.id, failed.id))

    expect(row).toMatchObject({ status: 'processing', failedStep: null })
    expect((await call(tokens.member, `/api/documents/${failed.id}/retry`, 'POST')).status).toBe(
      409,
    )
  })
})
