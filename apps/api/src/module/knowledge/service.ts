import { randomUUID } from 'node:crypto'
import { db, documents } from '@apeii/db'
import type { AddNoteInput, SearchKnowledgeInput } from '@apeii/plugin-knowledge'
import { eq } from 'drizzle-orm'
import { dayIn, familyTimezone } from '../family/service'
import { embed } from './embed'
import { deletePoints, searchPoints, upsertPoints } from './qdrant'

/** Passages returned to the agent per search. */
export const TOP_K = 5

/**
 * Cosine similarity below which a passage is not an answer. multilingual-e5 scores even
 * unrelated text high: in a measurement, same-language questions about a saved fact scored
 * 0.83 to 0.92 and out-of-scope questions 0.73 to 0.80 (service.test.ts keeps both honest).
 * ponytail: a fixed cut-off; a weak cross-language match (0.82 or less) is missed. Tune or
 * rerank if recall matters more.
 */
export const MIN_SCORE = 0.82

export type NoteView = { title: string; date: string }

export type AddNoteResult = { ok: true; note: NoteView } | { ok: false; reason: 'save-failed' }

export type KnowledgeHit = { text: string; source: string; type: string; date: string }

/** The first words of a note, one line, used as its title and citation. */
function titleOf(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim()

  return line.length > 60 ? `${line.slice(0, 57)}...` : line
}

/**
 * Saves a "remember that..." note: the Postgres record first, then its one Qdrant point. If
 * embedding or indexing fails the document is marked `failed` and nothing is searchable.
 */
export async function addNote(
  familyId: string,
  memberId: string,
  input: AddNoteInput,
  now = new Date(),
): Promise<AddNoteResult> {
  const date = dayIn(await familyTimezone(familyId), now)
  const title = titleOf(input.text)
  let documentId: string

  try {
    const [document] = await db
      .insert(documents)
      .values({
        familyId,
        docType: 'note',
        title,
        text: input.text,
        docDate: date,
        status: 'processing',
        visibility: input.visibility,
        createdBy: memberId,
      })
      .returning({ id: documents.id })

    documentId = document.id
  } catch {
    // A database error repeats the failing query with its values, which hold the note text.
    throw new Error('Could not save the note')
  }

  try {
    const [vector] = await embed([input.text], 'passage')

    await upsertPoints([
      {
        id: randomUUID(),
        vector,
        payload: {
          family_id: familyId,
          visibility: input.visibility,
          created_by: memberId,
          doc_type: 'note',
          source: title,
          source_id: documentId,
          date,
          text: input.text,
        },
      },
    ])
    await db.update(documents).set({ status: 'saved' }).where(eq(documents.id, documentId))
  } catch (error) {
    // Message only: the error never carries the note text.
    console.error(`[knowledge] note ${documentId} not indexed:`, (error as Error).message)

    // The point may exist if only the status update failed; remove it so a failed note is
    // never searchable. Both cleanups are best effort.
    await deletePoints({ must: [{ key: 'source_id', match: { value: documentId } }] }).catch(
      () => undefined,
    )
    await db
      .update(documents)
      .set({ status: 'failed', failedStep: 'embed' })
      .where(eq(documents.id, documentId))
      .catch(() => undefined)

    return { ok: false, reason: 'save-failed' }
  }

  return { ok: true, note: { title, date } }
}

/**
 * The family's best passages for a query. The family filter always comes first; a private
 * passage is only returned to the member who created it.
 */
export async function searchKnowledge(
  familyId: string,
  memberId: string,
  input: SearchKnowledgeInput,
): Promise<KnowledgeHit[]> {
  const [vector] = await embed([input.query], 'query')
  const hits = await searchPoints(
    vector,
    {
      must: [
        { key: 'family_id', match: { value: familyId } },
        {
          should: [
            { key: 'visibility', match: { value: 'shared' } },
            { key: 'created_by', match: { value: memberId } },
          ],
        },
      ],
    },
    TOP_K,
  )

  return hits
    .filter((hit) => hit.score >= MIN_SCORE)
    .map((hit) => ({
      text: hit.payload.text,
      source: hit.payload.source,
      type: hit.payload.doc_type,
      date: hit.payload.date,
    }))
}
