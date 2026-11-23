import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { db, documents, expenses } from '@apeii/db'
import { EvalOutcome, type EvalCase, type EvalMetric, type Proposal } from '@apeii/agents'
import { eq } from 'drizzle-orm'
import { processDocument } from '../src/module/document/intake'
import { saveUpload } from '../src/module/document/service'
import type { EvalFamily } from './family'

// Extraction (PRD 06): a sample photo runs through the real Document Intake workflow and the
// result is compared field by field with the hand labels in cases/extraction.json.

export type ExpectedItem = { kind: string[]; date: string; amount?: number }
export type ExtractionLabel = { id: string; file: string; docType: string; items: ExpectedItem[] }

type ActualItem = { kind: string; date: string | null; amount: number | null; title: string }
export type ExtractionOutput = {
  status: string
  failedStep: string | null
  docType: string | null
  items: ActualItem[]
}
export type FieldScore = { matched: number; total: number; problems: string[] }

const samples = path.join(import.meta.dirname, 'samples')

export async function extractionCases(): Promise<EvalCase<ExtractionLabel, ExtractionLabel>[]> {
  const labels = JSON.parse(
    await readFile(path.join(import.meta.dirname, 'cases/extraction.json'), 'utf8'),
  ) as ExtractionLabel[]

  return labels.map((label) => ({ id: label.id, input: label, expected: label }))
}

/** Uploads the sample as the parent, runs the intake steps and reads back what they produced. */
export function extractionTarget(family: EvalFamily) {
  return async (label: ExtractionLabel): Promise<ExtractionOutput> => {
    const bytes = await readFile(path.join(samples, label.file))
    const upload = await saveUpload(
      family.familyId,
      family.memberId,
      new File([bytes], label.file, { type: 'image/png' }),
    )

    if (!upload.ok) throw new Error(`Upload rejected: ${upload.error}`)

    await processDocument(upload.document.id)

    const [doc] = await db.select().from(documents).where(eq(documents.id, upload.document.id))
    const spent = await db.select().from(expenses).where(eq(expenses.documentId, doc.id))

    if (doc.status === 'failed') {
      return { status: doc.status, failedStep: doc.failedStep, docType: null, items: [] }
    }

    // A task is due on its deadline; an event or bill on its date (the same rule as the M1 card).
    const proposal = doc.proposal as Proposal | null
    const proposed = (proposal?.items ?? []).map((item) => ({
      kind: item.kind,
      date:
        (item.kind === 'task' ? (item.deadline ?? item.date) : (item.date ?? item.deadline)) ??
        null,
      amount: item.amount ?? null,
      title: item.title,
    }))
    const recorded = spent.map((expense) => ({
      kind: 'expense',
      date: expense.spentOn,
      amount: expense.amount,
      title: expense.note ?? '',
    }))

    return {
      status: doc.status,
      failedStep: null,
      docType: doc.docType,
      items: [...proposed, ...recorded],
    }
  }
}

/**
 * Fields: the document type, then kind, date and amount (when labelled) of each expected item.
 * Each expected item takes the unused actual item that matches most of its fields. An extra
 * item that carries a date or an amount counts as one more field, missed: inventing a payment
 * or a deadline is an error. Extra undated items (such as "return the signed form") are fine.
 */
export function scoreExtraction(label: ExtractionLabel, output: ExtractionOutput): FieldScore {
  const problems: string[] = []
  let matched = 0
  let total = 1

  if (output.docType === label.docType) matched++
  else problems.push(`docType ${output.docType ?? '-'}, expected ${label.docType}`)

  if (output.failedStep) problems.push(`intake failed at ${output.failedStep}`)

  const used = new Set<number>()

  for (const expected of label.items) {
    const fields = expected.amount === undefined ? 2 : 3
    const hits = (item: ActualItem) =>
      Number(expected.kind.includes(item.kind)) +
      Number(item.date === expected.date) +
      Number(expected.amount !== undefined && item.amount === expected.amount)

    let best = -1
    let bestHits = 0

    output.items.forEach((item, index) => {
      if (!used.has(index) && hits(item) > bestHits) {
        best = index
        bestHits = hits(item)
      }
    })

    total += fields
    matched += bestHits

    if (best >= 0) used.add(best)

    if (bestHits < fields) {
      const got = best >= 0 ? JSON.stringify(output.items[best]) : 'nothing'

      problems.push(`expected ${JSON.stringify(expected)}, got ${got}`)
    }
  }

  output.items.forEach((item, index) => {
    if (used.has(index) || (!item.date && !item.amount)) return

    total++
    problems.push(`extra item ${JSON.stringify(item)}`)
  })

  return { matched, total, problems }
}

export const fieldsMetric: EvalMetric<
  ExtractionLabel,
  ExtractionOutput,
  FieldScore,
  ExtractionLabel,
  'fields'
> = {
  name: 'fields',
  dataType: 'NUMERIC',
  projectScore: (score) => score.matched / score.total,
  evaluate: ({ case: testCase, output }) => {
    const score = scoreExtraction(testCase.input, output)
    const comment = score.problems.join('; ') || undefined

    return score.matched === score.total
      ? EvalOutcome.pass(score, { comment })
      : EvalOutcome.fail(score, { comment })
  },
}
