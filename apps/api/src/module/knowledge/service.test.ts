import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db, documents, families, familyMembers, user } from '@apeii/db'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { app } from '../../app'
import { embed } from './embed'
import { deletePoints, searchPoints, upsertPoints } from './qdrant'
import { addNote, searchKnowledge } from './service'

// upsertPoints stays real except in the one test that makes indexing fail.
vi.mock('./qdrant', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./qdrant')>()

  return { ...actual, upsertPoints: vi.fn(actual.upsertPoints) }
})

const origin = 'http://localhost:5174'
const stamp = Date.now()
const emails = {
  a: `kn-a-${stamp}@example.com`,
  member: `kn-m-${stamp}@example.com`,
  b: `kn-b-${stamp}@example.com`,
}
const tokens = { a: '', member: '', b: '' }
const familyIds: string[] = []
const ids = { a: '', member: '', b: '' }
const scratchFamily = randomUUID()

async function signUp(email: string): Promise<string> {
  const response = await app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password1', name: 'Kn' }),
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
    const created = await call(tokens[key], '/api/families', 'POST', { name: `Knowledge ${key}` })

    familyIds.push(((await created.json()) as { id: string }).id)
  }

  await call(tokens.a, '/api/families/mine/members', 'POST', {
    displayName: 'Member',
    role: 'member',
    email: emails.member,
  })

  ids.a = await memberIdOf(emails.a)
  ids.member = await memberIdOf(emails.member)
  ids.b = await memberIdOf(emails.b)

  // The first call loads (and, once, downloads) the embedding model.
  await embed(['warm up'], 'query')
}, 300_000)

afterAll(async () => {
  for (const id of [...familyIds, scratchFamily]) {
    await deletePoints({ must: [{ key: 'family_id', match: { value: id } }] })
  }

  for (const id of familyIds) {
    await db.delete(families).where(eq(families.id, id))
  }

  for (const email of Object.values(emails)) {
    await db.delete(user).where(eq(user.email, email))
  }
})

describe('embeddings and Qdrant (M8.1)', () => {
  test('embeds sentences and finds the one that answers a question', async () => {
    const sentences = [
      'The Wi-Fi password is hello123',
      'Piano lessons are every Tuesday at 4 pm',
      'The dentist is Dr. Sari, phone 0812-555-0101',
    ]
    const vectors = await embed(sentences, 'passage')

    expect(vectors[0]).toHaveLength(384)

    await upsertPoints(
      sentences.map((text, i) => ({
        id: randomUUID(),
        vector: vectors[i],
        payload: {
          family_id: scratchFamily,
          visibility: 'shared',
          created_by: randomUUID(),
          doc_type: 'note',
          source: text,
          source_id: randomUUID(),
          date: '2026-11-22',
          text,
        },
      })),
    )

    const [query] = await embed(["what's the dentist's phone number?"], 'query')
    const hits = await searchPoints(
      query,
      { must: [{ key: 'family_id', match: { value: scratchFamily } }] },
      3,
    )

    expect(hits[0].payload.text).toBe(sentences[2])
  })
})

describe('remember a note (M8.2)', () => {
  test('saves a document and one point carrying the family id', async () => {
    const result = await addNote(familyIds[0], ids.a, {
      text: 'Password Wi-Fi rumah adalah hello123',
      visibility: 'shared',
    })

    expect(result).toMatchObject({
      ok: true,
      note: { title: 'Password Wi-Fi rumah adalah hello123' },
    })

    const rows = await db.select().from(documents).where(eq(documents.familyId, familyIds[0]))
    const note = rows.find((r) => r.text === 'Password Wi-Fi rumah adalah hello123')

    expect(note).toMatchObject({
      docType: 'note',
      status: 'saved',
      visibility: 'shared',
      createdBy: ids.a,
    })
    expect(note?.docDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    const [vector] = await embed(['wifi password'], 'query')
    const hits = await searchPoints(
      vector,
      {
        must: [
          { key: 'family_id', match: { value: familyIds[0] } },
          { key: 'source_id', match: { value: note?.id ?? '' } },
        ],
      },
      5,
    )

    expect(hits).toHaveLength(1)
    expect(hits[0].payload).toMatchObject({
      doc_type: 'note',
      created_by: ids.a,
      visibility: 'shared',
    })
  })

  test('a long first line becomes a short title', async () => {
    const result = await addNote(familyIds[0], ids.a, {
      text: `House rule: ${'quiet after nine '.repeat(10)}`,
      visibility: 'shared',
    })

    expect(result.ok && result.note.title.length).toBeLessThanOrEqual(60)
  })

  test('a failed index marks the document failed and leaves nothing searchable', async () => {
    vi.mocked(upsertPoints).mockRejectedValueOnce(new Error('Qdrant upsert points failed with 500'))

    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const result = await addNote(familyIds[0], ids.a, {
      text: 'This note will not be indexed',
      visibility: 'shared',
    })

    spy.mockRestore()
    expect(result).toEqual({ ok: false, reason: 'save-failed' })

    const rows = await db.select().from(documents).where(eq(documents.familyId, familyIds[0]))
    const failed = rows.find((r) => r.text === 'This note will not be indexed')

    expect(failed).toMatchObject({ status: 'failed', failedStep: 'embed' })
    const hits = await searchKnowledge(familyIds[0], ids.a, {
      query: 'This note will not be indexed',
    })

    expect(hits.map((hit) => hit.text)).not.toContain('This note will not be indexed')
  })
})

describe('search knowledge (M8.3, M8.4)', () => {
  test('answers a question in Indonesian and in English with the note and its source', async () => {
    for (const query of ['password wifi apa?', "what's the Wi-Fi password?"]) {
      const hits = await searchKnowledge(familyIds[0], ids.member, { query })

      expect(hits[0]).toMatchObject({
        text: 'Password Wi-Fi rumah adalah hello123',
        source: 'Password Wi-Fi rumah adalah hello123',
        type: 'note',
      })
      expect(hits[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  test('returns nothing for out-of-scope questions', async () => {
    for (const query of [
      'who won the football match?',
      'what is the capital of France?',
      'berapa harga bitcoin hari ini?',
    ]) {
      expect(await searchKnowledge(familyIds[0], ids.a, { query })).toEqual([])
    }
  })

  test("another family never gets this family's notes", async () => {
    expect(await searchKnowledge(familyIds[1], ids.b, { query: 'password wifi apa?' })).toEqual([])
  })

  test('a private note is only returned to its creator', async () => {
    await addNote(familyIds[0], ids.member, {
      text: 'Kode brankas kamar adalah 4821',
      visibility: 'private',
    })

    const query = { query: 'kode brankas' }

    expect((await searchKnowledge(familyIds[0], ids.member, query))[0]?.text).toBe(
      'Kode brankas kamar adalah 4821',
    )
    expect(await searchKnowledge(familyIds[0], ids.a, query)).toEqual([])
  })
})
