import { readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  classifyDocument,
  extractItems,
  Pipeline,
  readDocumentImage,
  type Classification,
  type Proposal,
} from '@apeii/agents'
import { db, documents, expenses } from '@apeii/db'
import { pipelineObservability } from '@apeii/observability'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { createExpense } from '../expense/service'
import { dayIn, familyTimezone } from '../family/service'
import { indexDocument, removeDocumentPoints } from '../knowledge/service'
import { uploadDir } from './service'

// The Document Intake workflow (PRD 03, S-31): read, classify, chunk + embed, extract. Each
// step is a pipeline stage, so Lens shows one span per step. Asking for approval and creating
// tasks, bills and events come with M9.4.

type Doc = {
  id: string
  familyId: string
  createdBy: string
  visibility: string
  filePath: string
  mimeType: string
  today: string
}

type Read = Doc & { text: string }
type Classified = Read & Classification
type Embedded = Classified

export type IntakeStep = 'read' | 'classify' | 'embed' | 'extract'

/** Names the step that failed; stored as `documents.failed_step`. */
export class IntakeError extends Error {
  readonly step: IntakeStep

  constructor(step: IntakeStep, cause: unknown) {
    super(`Intake step ${step} failed: ${(cause as Error).message}`, { cause })
    this.step = step
  }
}

/** Runs a step and tags any failure with its name. */
function guarded<Input, Output>(step: IntakeStep, run: (input: Input) => Promise<Output>) {
  return {
    id: step,
    run: async ({ input }: { input: Input }) => {
      try {
        return await run(input)
      } catch (error) {
        throw new IntakeError(step, error)
      }
    },
  }
}

const pipeline = new Pipeline({
  id: 'document-intake',
  inputSchema: z.object({ documentId: z.string().uuid() }),
  observability: pipelineObservability,
})
  .step({
    id: 'load',
    run: async ({ input }): Promise<Doc> => {
      const [row] = await db.select().from(documents).where(eq(documents.id, input.documentId))

      if (!row?.filePath || !row.mimeType) throw new Error('Document has no file')

      return {
        id: row.id,
        familyId: row.familyId,
        createdBy: row.createdBy,
        visibility: row.visibility,
        filePath: row.filePath,
        mimeType: row.mimeType,
        today: dayIn(await familyTimezone(row.familyId), new Date()),
      }
    },
  })
  .step(
    guarded('read', async (doc: Doc): Promise<Read> => {
      const bytes = await readFile(path.join(uploadDir(), doc.filePath))
      const text = await readDocumentImage({
        data: bytes.toString('base64'),
        mediaType: doc.mimeType,
      })

      await db.update(documents).set({ text }).where(eq(documents.id, doc.id))

      return { ...doc, text }
    }),
  )
  .step(
    guarded('classify', async (doc: Read): Promise<Classified> => {
      const result = await classifyDocument(doc.text, doc.today)

      await db
        .update(documents)
        .set({ docType: result.docType, title: result.title, docDate: result.docDate ?? null })
        .where(eq(documents.id, doc.id))

      return { ...doc, ...result }
    }),
  )
  .step(
    guarded('embed', async (doc: Classified): Promise<Embedded> => {
      await indexDocument({
        id: doc.id,
        familyId: doc.familyId,
        createdBy: doc.createdBy,
        visibility: doc.visibility,
        docType: doc.docType,
        title: doc.title,
        date: doc.docDate ?? doc.today,
        text: doc.text,
      })

      return doc
    }),
  )
  .step(
    guarded('extract', async (doc: Embedded): Promise<Proposal> => {
      const extracted = await extractItems(doc.text, doc.today)
      // A receipt is money already spent: it is recorded now, by the uploader, with no approval
      // and no reminder (S-31). An expense item with no amount cannot be recorded and is dropped.
      // The model sometimes lists one receipt twice: one amount on one day is one expense.
      // ponytail: two equal purchases on the same day in one document merge into one.
      const seen = new Set<string>()
      const receipts = extracted.items.filter((item) => {
        const key = `${item.amount}|${item.date}`

        if (item.kind !== 'expense' || seen.has(key)) return false

        seen.add(key)

        return true
      })
      const proposal = { items: extracted.items.filter((item) => item.kind !== 'expense') }
      const hasItems = proposal.items.length > 0

      // Replace, not add, so running the steps again never doubles an expense.
      await db.delete(expenses).where(eq(expenses.documentId, doc.id))

      for (const item of receipts) {
        if (!item.amount) continue

        await createExpense(
          doc.familyId,
          doc.createdBy,
          {
            amount: item.amount,
            spentOn: item.date ?? doc.docDate ?? doc.today,
            note: item.title.slice(0, 200),
            visibility: doc.visibility === 'private' ? 'private' : 'shared',
          },
          undefined,
          doc.id,
        )
      }

      await db
        .update(documents)
        .set({
          proposal: hasItems ? proposal : null,
          status: hasItems ? 'needs_approval' : 'saved',
        })
        .where(eq(documents.id, doc.id))

      return proposal
    }),
  )

/**
 * Runs the intake steps for an uploaded document (status `processing`). On a failed step the
 * document becomes `failed` with the step named, its chunks are removed and nothing else is
 * created. Never throws: it runs in the background of the upload request.
 */
export async function processDocument(documentId: string): Promise<void> {
  try {
    await pipeline.run({ input: { documentId } })
  } catch (error) {
    // A failure before any step names 'read': the document could not be loaded to be read.
    const step: IntakeStep = error instanceof IntakeError ? error.step : 'read'

    // Message only: errors from the model or the database can carry document text.
    console.error(`[intake] document ${documentId} failed at ${step}:`, (error as Error).message)

    await removeDocumentPoints(documentId).catch(() => undefined)
    await db
      .update(documents)
      .set({ status: 'failed', failedStep: step })
      .where(eq(documents.id, documentId))
      .catch(() => undefined)
  }
}
