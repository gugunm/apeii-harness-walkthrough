import { Agent } from '@anvia/core'
import { extract } from '@anvia/core/extractor'
import { z } from 'zod'
import { createModel } from './model'

// The LLM steps of the Document Intake workflow (PRD 03): read, classify, extract. The fixed
// steps (embed, save, approve) live in apps/api, which assembles the pipeline.

export const docTypes = ['school', 'bill', 'other'] as const

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')

export const classificationSchema = z.object({
  docType: z.enum(docTypes),
  // Short citation such as "School trip letter" or "Indomaret receipt".
  title: z.string().min(1).max(120),
  // The date printed on the document, if there is one.
  docDate: isoDate.nullish(),
})

export type Classification = z.infer<typeof classificationSchema>

export const proposalItemSchema = z.object({
  kind: z.enum(['task', 'bill', 'event', 'expense']),
  title: z.string().min(1).max(200),
  // The day an event happens or an expense was paid.
  date: isoDate.nullish(),
  // Rupiah, whole number.
  amount: z.number().int().positive().nullish(),
  // The last day to do or pay a task, or a bill's due date.
  deadline: isoDate.nullish(),
})

export const proposalSchema = z.object({ items: z.array(proposalItemSchema).max(20) })

export type ProposalItem = z.infer<typeof proposalItemSchema>
export type Proposal = z.infer<typeof proposalSchema>

export type DocumentImage = { data: string; mediaType: string }

const READ_INSTRUCTIONS = `You read photographed documents for an Indonesian family organizer.
Transcribe all the text in the photo exactly as written, in its original language, keeping names, dates, numbers and amounts unchanged. Keep the line breaks. Output only the transcription, with no comment. If the photo has no readable text, output exactly: NO TEXT`

/** Step 1: read the text out of a photo with the vision model. */
export async function readDocumentImage(image: DocumentImage): Promise<string> {
  const { completion, effort } = await createModel()
  const agent = new Agent({
    id: 'intake-read',
    model: completion,
    instructions: READ_INSTRUCTIONS,
    maxTurns: 1,
  })
  const outcome = await agent.generate({
    prompt: {
      role: 'user',
      content: [
        { type: 'text', text: 'Transcribe this document.' },
        { type: 'image', image: { type: 'data', data: image.data }, mediaType: image.mediaType },
      ],
    },
    controls: effort ? { reasoningEffort: effort } : undefined,
  })

  if (outcome.type !== 'response') throw new Error(`Reading stopped: ${outcome.type}`)

  const text = outcome.text.trim()

  if (!text || text === 'NO TEXT') throw new Error('No text found in the photo')

  return text
}

/** Step 2: the document type, a short title and the printed date. */
export async function classifyDocument(text: string, today: string): Promise<Classification> {
  const { completion } = await createModel()
  const result = await extract({
    model: completion,
    text,
    outputSchema: classificationSchema,
    temperature: 0,
    instructions: `Classify this document text for a family organizer. Today is ${today}.
- docType: "school" for anything from a school or kindergarten (letters, trips, fees, report cards), "bill" for an invoice, utility bill or receipt for money paid, "other" for anything else.
- title: a short citation in the document's language, for example "Surat study tour kelas 5" or "Indomaret receipt".
- docDate: the date printed on the document as YYYY-MM-DD (resolve a missing year from today), or null if none.`,
  })

  return result.output
}

/** Step 4: the action items in the text. A parent approves them before anything is created. */
export async function extractItems(text: string, today: string): Promise<Proposal> {
  const { completion } = await createModel()
  const result = await extract({
    model: completion,
    text,
    outputSchema: proposalSchema,
    temperature: 0,
    instructions: `List the action items of this document for a family organizer. Today is ${today}; resolve a missing year from it. Use only what the text states. Never invent an item, date or amount. If there is nothing to do, return an empty list.
Kinds:
- "event": something that happens on a day, such as a school trip or a meeting. date is that day.
- "task": something a family member must do, such as sign and return a form, bring an item, or make a one-time payment a school asks for. Put the last day to do it in deadline and any payment in amount.
- "bill": an invoice or utility bill. amount is the total in rupiah; deadline is its due date, the last day to pay ("jatuh tempo", "batas akhir pembayaran", "bayar sebelum").
- "expense": a receipt for money already spent. One receipt is one expense item, listed once: amount is its total, date is the purchase date.
Rules:
- Every item must come from a sentence in the text. Never add a placeholder, example or filler item.
- Every payment (a task to pay, or a bill) must carry its amount in amount and its last day to pay in deadline when the text gives them, never only in the title. Amounts are whole rupiah numbers (Rp150.000 is 150000).
- Example: "Biaya Rp150.000 dibayar paling lambat 1 Desember 2026" is {"kind":"task","title":"Bayar biaya study tour","amount":150000,"deadline":"2026-12-01"}.
- Example: a phone bill "Total Rp275.000, harap dibayar sebelum 25 Maret 2027" is {"kind":"bill","title":"Tagihan telepon","amount":275000,"deadline":"2027-03-25"}.
- Dates are YYYY-MM-DD. Leave a field out when the text does not give it.`,
  })

  return result.output
}
