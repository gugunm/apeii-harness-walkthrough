import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { eq } from 'drizzle-orm'
import { db, documents, families, user } from '@apeii/db'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { app } from '../../app'

// The intake steps have their own test; here only the upload is under test.
vi.mock('./intake', () => ({ processDocument: vi.fn() }))

const origin = 'http://localhost:5174'
const email = `doc-${Date.now()}@example.com`
let token = ''
let familyId = ''
let uploadRoot = ''

// Smallest bytes the signature check accepts.
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0])
const pdf = new TextEncoder().encode('%PDF-1.4 not a photo')

function upload(file: File | null, auth = true) {
  const form = new FormData()

  if (file) form.set('file', file)

  const headers: Record<string, string> = { origin }

  if (auth) headers.authorization = `Bearer ${token}`

  return app.request('/api/documents', { method: 'POST', headers, body: form })
}

beforeAll(async () => {
  uploadRoot = await mkdtemp(path.join(tmpdir(), 'kinora-uploads-'))
  process.env.UPLOAD_DIR = uploadRoot

  const signUp = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name: 'Doc' }),
  })

  token = signUp.headers.get('set-auth-token') ?? ''

  const created = await app.request('/api/families', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, origin },
    body: JSON.stringify({ name: 'Documents' }),
  })

  familyId = ((await created.json()) as { id: string }).id
})

afterAll(async () => {
  await db.delete(families).where(eq(families.id, familyId))
  await db.delete(user).where(eq(user.email, email))
  await rm(uploadRoot, { recursive: true, force: true })
  delete process.env.UPLOAD_DIR
})

describe('document upload (M9.1)', () => {
  test('saves a photo and a processing row for the family', async () => {
    const response = await upload(new File([jpeg], '../trip letter.jpg', { type: 'image/jpeg' }))
    const body = (await response.json()) as { id: string; title: string; status: string }

    expect(response.status).toBe(201)
    expect(body).toMatchObject({ title: 'trip letter.jpg', status: 'processing' })

    const [row] = await db.select().from(documents).where(eq(documents.id, body.id))

    expect(row).toMatchObject({ familyId, mimeType: 'image/jpeg', status: 'processing' })
    expect(row.filePath).toBe(`${familyId}/${body.id}.jpg`)
    expect(existsSync(path.join(uploadRoot, row.filePath ?? ''))).toBe(true)
  })

  test('rejects a PDF, and a text file renamed to .jpg, without saving anything', async () => {
    const before = await db.select().from(documents).where(eq(documents.familyId, familyId))

    for (const file of [
      new File([pdf], 'letter.pdf', { type: 'application/pdf' }),
      new File([pdf], 'fake.jpg', { type: 'image/jpeg' }),
    ]) {
      const response = await upload(file)

      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: 'unsupported-type' })
    }

    const after = await db.select().from(documents).where(eq(documents.familyId, familyId))

    expect(after).toHaveLength(before.length)
  })

  test('rejects a file over 10 MB', async () => {
    const big = new Uint8Array(10 * 1024 * 1024 + 1)

    big.set(jpeg)

    const response = await upload(new File([big], 'big.jpg', { type: 'image/jpeg' }))

    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: 'too-large' })
  })

  test('rejects a request without a file and one without a token', async () => {
    expect((await upload(null)).status).toBe(400)
    expect((await upload(new File([jpeg], 'a.jpg'), false)).status).toBe(401)
  })
})
