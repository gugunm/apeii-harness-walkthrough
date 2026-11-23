import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { classifyDocument, extractItems, readDocumentImage } from '@apeii/agents'
import { db, documents, expenses, families, familyMembers, user } from '@apeii/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { app } from '../../app'
import { embed } from '../knowledge/embed'
import { deletePoints } from '../knowledge/qdrant'
import { chunkText, searchKnowledge } from '../knowledge/service'
import { processDocument } from './intake'

// The three LLM steps are replaced; the pipeline, database, embeddings and Qdrant are real.
vi.mock('@apeii/agents', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@apeii/agents')>()),
  readDocumentImage: vi.fn(),
  classifyDocument: vi.fn(),
  extractItems: vi.fn(),
}))

const origin = 'http://localhost:5174'
const stamp = Date.now()
const emails = [`intake-a-${stamp}@example.com`, `intake-b-${stamp}@example.com`]
const family = { a: '', b: '' }
let memberA = ''
let uploadRoot = ''

const LETTER = `SD Harapan Bangsa
Surat Pemberitahuan Study Tour Kelas 5
Study tour ke Museum Nasional pada tanggal 5 Desember 2026.
Biaya Rp150.000 dibayar paling lambat 1 Desember 2026.`

async function signUp(email: string) {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name: 'Intake' }),
  })

  return response.headers.get('set-auth-token') ?? ''
}

async function createFamily(token: string, name: string) {
  const response = await app.request('/api/families', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, origin },
    body: JSON.stringify({ name }),
  })

  return ((await response.json()) as { id: string }).id
}

/** A `processing` document with a file on disk, as the upload leaves it. */
async function upload(): Promise<string> {
  const id = randomUUID()
  const filePath = `${family.a}/${id}.jpg`

  await mkdir(path.join(uploadRoot, family.a), { recursive: true })
  await writeFile(path.join(uploadRoot, filePath), new Uint8Array([0xff, 0xd8, 0xff]))
  await db.insert(documents).values({
    id,
    familyId: family.a,
    docType: 'other',
    title: 'photo-1.jpg',
    filePath,
    mimeType: 'image/jpeg',
    createdBy: memberA,
  })

  return id
}

const rowOf = async (id: string) =>
  (await db.select().from(documents).where(eq(documents.id, id)))[0]

const foundIn = async (familyId: string, query: string) =>
  (await searchKnowledge(familyId, memberA, { query })).map((hit) => hit.source)

beforeAll(async () => {
  uploadRoot = await mkdtemp(path.join(tmpdir(), 'kinora-intake-'))
  process.env.UPLOAD_DIR = uploadRoot
  family.a = await createFamily(await signUp(emails[0]), 'Intake A')
  family.b = await createFamily(await signUp(emails[1]), 'Intake B')
  ;[{ id: memberA }] = await db
    .select({ id: familyMembers.id })
    .from(familyMembers)
    .where(eq(familyMembers.familyId, family.a))
  await embed(['warm up'], 'query')
}, 300_000)

beforeEach(() => {
  vi.mocked(readDocumentImage).mockResolvedValue(LETTER)
  vi.mocked(classifyDocument).mockResolvedValue({
    docType: 'school',
    title: 'Surat study tour kelas 5',
    docDate: '2026-11-20',
  })
  vi.mocked(extractItems).mockResolvedValue({
    items: [
      { kind: 'event', title: 'Study tour ke Museum Nasional', date: '2026-12-05' },
      { kind: 'task', title: 'Bayar biaya study tour', amount: 150000, deadline: '2026-12-01' },
    ],
  })
})

afterAll(async () => {
  for (const id of Object.values(family)) {
    await deletePoints({ must: [{ key: 'family_id', match: { value: id } }] })
    await db.delete(families).where(eq(families.id, id))
  }

  for (const email of emails) await db.delete(user).where(eq(user.email, email))

  await rm(uploadRoot, { recursive: true, force: true })
  delete process.env.UPLOAD_DIR
})

describe('document intake steps (M9.2)', () => {
  test('a letter is read, classified, searchable and has a proposal waiting for approval', async () => {
    const id = await upload()

    await processDocument(id)

    const row = await rowOf(id)

    expect(row).toMatchObject({
      status: 'needs_approval',
      docType: 'school',
      title: 'Surat study tour kelas 5',
      docDate: '2026-11-20',
      text: LETTER,
      failedStep: null,
    })
    expect(row.proposal).toEqual({
      items: [
        { kind: 'event', title: 'Study tour ke Museum Nasional', date: '2026-12-05' },
        { kind: 'task', title: 'Bayar biaya study tour', amount: 150000, deadline: '2026-12-01' },
      ],
    })

    const hits = await searchKnowledge(family.a, memberA, { query: 'Kapan study tour kelas 5?' })

    expect(hits[0]).toMatchObject({ source: 'Surat study tour kelas 5', type: 'school' })
    expect(hits[0].text).toContain('5 Desember 2026')
    // Another family never sees it.
    expect(await foundIn(family.b, 'Kapan study tour kelas 5?')).toEqual([])
  })

  test('a document without action items ends saved, with no proposal', async () => {
    vi.mocked(extractItems).mockResolvedValue({ items: [] })

    const id = await upload()

    await processDocument(id)

    expect(await rowOf(id)).toMatchObject({ status: 'saved', proposal: null })
  })

  test('a failed step marks the document failed and leaves no chunks', async () => {
    vi.mocked(classifyDocument).mockRejectedValue(new Error('model down'))

    const failedAtClassify = await upload()

    await processDocument(failedAtClassify)
    expect(await rowOf(failedAtClassify)).toMatchObject({
      status: 'failed',
      failedStep: 'classify',
      proposal: null,
    })

    // Extraction runs after the chunks exist: they must be removed again.
    vi.mocked(classifyDocument).mockResolvedValue({
      docType: 'school',
      title: 'Surat yang gagal',
      docDate: null,
    })
    vi.mocked(extractItems).mockRejectedValue(new Error('bad json'))

    const failedAtExtract = await upload()

    await processDocument(failedAtExtract)
    expect(await rowOf(failedAtExtract)).toMatchObject({ status: 'failed', failedStep: 'extract' })
    expect(await foundIn(family.a, 'Surat yang gagal')).not.toContain('Surat yang gagal')
  })
})

describe('receipts (M9.3)', () => {
  const expensesOf = (documentId: string) =>
    db.select().from(expenses).where(eq(expenses.documentId, documentId))

  test('a receipt records an expense for the uploader at once and needs no approval', async () => {
    // Listed twice by the model, recorded once.
    vi.mocked(extractItems).mockResolvedValue({
      items: [
        { kind: 'expense', title: 'Indomaret', date: '2026-11-12', amount: 85000 },
        { kind: 'expense', title: 'Belanja Indomaret', date: '2026-11-12', amount: 85000 },
      ],
    })

    const id = await upload()

    await processDocument(id)

    expect(await rowOf(id)).toMatchObject({ status: 'saved', proposal: null })
    expect(await expensesOf(id)).toMatchObject([
      {
        familyId: family.a,
        amount: 85000,
        spentOn: '2026-11-12',
        note: 'Indomaret',
        spentBy: memberA,
        createdBy: memberA,
        visibility: 'shared',
      },
    ])

    // Running the steps again replaces the expense; it never doubles.
    await processDocument(id)
    expect(await expensesOf(id)).toHaveLength(1)
  })

  test('only the other items wait for approval; an expense without an amount is dropped', async () => {
    vi.mocked(extractItems).mockResolvedValue({
      items: [
        { kind: 'expense', title: 'Parkir', date: '2026-11-12', amount: 5000 },
        { kind: 'expense', title: 'Unreadable total' },
        { kind: 'task', title: 'Bring the signed form' },
      ],
    })

    const id = await upload()

    await processDocument(id)

    expect(await rowOf(id)).toMatchObject({
      status: 'needs_approval',
      proposal: { items: [{ kind: 'task', title: 'Bring the signed form' }] },
    })
    expect(await expensesOf(id)).toMatchObject([{ amount: 5000, note: 'Parkir' }])
  })

  test('a failed extract step creates no expense', async () => {
    vi.mocked(extractItems).mockRejectedValue(new Error('bad json'))

    const id = await upload()

    await processDocument(id)

    expect(await rowOf(id)).toMatchObject({ status: 'failed', failedStep: 'extract' })
    expect(await expensesOf(id)).toHaveLength(0)
  })
})

describe('chunkText', () => {
  test('keeps short text whole and splits long text into chunks of at most 800 characters', () => {
    expect(chunkText('One.\n\nTwo.')).toEqual(['One.\n\nTwo.'])

    const long = Array.from({ length: 30 }, (_, i) => `Paragraph ${i} ${'x'.repeat(100)}`).join(
      '\n\n',
    )
    const chunks = chunkText(long)

    expect(chunks.length).toBeGreaterThan(2)
    expect(chunks.every((chunk) => chunk.length <= 800)).toBe(true)
    expect(chunkText('y'.repeat(2000))).toHaveLength(3)
  })
})
