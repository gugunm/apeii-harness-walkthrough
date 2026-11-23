import { randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Proposal } from '@apeii/agents'
import { db, documents, familyMembers } from '@apeii/db'
import { and, eq, or } from 'drizzle-orm'
import { createBill } from '../bill/service'
import { createEvent } from '../event/service'
import { createTask } from '../task/service'
import type { ApproveItem } from './schema'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

/** Where uploaded files live (docs/decision/0013): a Docker volume mounts here in production. */
export function uploadDir(): string {
  return path.resolve(process.env.UPLOAD_DIR ?? 'data/uploads')
}

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, i) => bytes[offset + i] === byte)

/** Decides the type from the first bytes, never from the name or the type the client declared. */
function sniffImage(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' }

  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return { mime: 'image/png', ext: 'png' }

  const isWebp =
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)

  return isWebp ? { mime: 'image/webp', ext: 'webp' } : null
}

/** The file name is the citation; strip any path and control characters. */
function titleOf(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? ''
  const clean = Array.from(base)
    .filter((char) => char.charCodeAt(0) >= 32)
    .join('')
    .trim()
    .slice(0, 120)

  return clean || 'Photo'
}

export type UploadResult =
  | { ok: true; document: { id: string; title: string; status: string } }
  | { ok: false; error: 'too-large' | 'unsupported-type' }

/**
 * Saves the photo and a `documents` row with status `processing`. The steps that read it
 * (classify, embed, extract) come with M9.2; until then the row stays `processing`.
 */
export async function saveUpload(
  familyId: string,
  memberId: string,
  file: File,
): Promise<UploadResult> {
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: 'too-large' }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const kind = sniffImage(bytes)

  if (!kind) return { ok: false, error: 'unsupported-type' }

  const id = randomUUID()
  const filePath = `${familyId}/${id}.${kind.ext}`
  const absolute = path.join(uploadDir(), filePath)

  await mkdir(path.dirname(absolute), { recursive: true })
  await writeFile(absolute, bytes)

  try {
    const [row] = await db
      .insert(documents)
      .values({
        id,
        familyId,
        // Placeholder until the classify step (M9.2) sets school, bill or other.
        docType: 'other',
        title: titleOf(file.name),
        filePath,
        mimeType: kind.mime,
        status: 'processing',
        createdBy: memberId,
      })
      .returning({ id: documents.id, title: documents.title, status: documents.status })

    return { ok: true, document: row }
  } catch (error) {
    await rm(absolute, { force: true })
    throw error
  }
}

export type DocumentView = {
  id: string
  title: string
  docType: string
  docDate: string | null
  status: string
  failedStep: string | null
  proposal: Proposal | null
  uploader: string
  createdAt: string
}

/** The family's document if the member may see it (a private one only by its uploader). */
async function findVisible(familyId: string, memberId: string, documentId: string) {
  const [row] = await db
    .select({ document: documents, uploader: familyMembers.displayName })
    .from(documents)
    .innerJoin(familyMembers, eq(familyMembers.id, documents.createdBy))
    .where(
      and(
        eq(documents.id, documentId),
        eq(documents.familyId, familyId),
        or(eq(documents.visibility, 'shared'), eq(documents.createdBy, memberId)),
      ),
    )

  return row
}

export async function getDocument(
  familyId: string,
  memberId: string,
  documentId: string,
): Promise<DocumentView | null> {
  const row = await findVisible(familyId, memberId, documentId)

  if (!row) return null

  const { document } = row

  return {
    id: document.id,
    title: document.title,
    docType: document.docType,
    docDate: document.docDate,
    status: document.status,
    failedStep: document.failedStep,
    proposal: (document.proposal as Proposal | null) ?? null,
    uploader: row.uploader,
    createdAt: document.createdAt.toISOString(),
  }
}

export type CreatedRecord = { kind: ApproveItem['kind']; id: string; title: string }

export type ApproveResult =
  | { ok: true; created: CreatedRecord[] }
  | { ok: false; error: 'not-found' | 'not-pending' }
  | { ok: false; error: 'unknown-assignee'; index: number }

/** "Bayar study tour" with 150000 becomes "Bayar study tour (Rp150.000)": tasks have no amount. */
function withAmount(title: string, amount: number | undefined): string {
  if (!amount) return title

  const rupiah = `Rp${amount.toLocaleString('id-ID')}`

  if (title.includes(rupiah)) return title

  const suffix = ` (${rupiah})`

  return `${title.slice(0, 100 - suffix.length)}${suffix}`
}

async function createRecord(
  familyId: string,
  memberId: string,
  documentId: string,
  visibility: 'shared' | 'private',
  item: ApproveItem,
  assignee: string | undefined,
): Promise<CreatedRecord> {
  if (item.kind === 'event') {
    const result = await createEvent(
      familyId,
      memberId,
      { title: item.title, date: item.date, attendee: assignee, visibility },
      documentId,
    )

    if (!result.ok) throw new Error(`Event not created: ${result.reason}`)

    return { kind: 'event', id: result.event.id, title: result.event.title }
  }

  if (item.kind === 'bill') {
    const bill = await createBill(
      familyId,
      memberId,
      { name: item.title, amount: item.amount, repeat: 'once', dueDate: item.date, visibility },
      new Date(),
      documentId,
    )

    return { kind: 'bill', id: bill.id, title: bill.name }
  }

  const result = await createTask(
    familyId,
    memberId,
    {
      title: withAmount(item.title, item.amount),
      assignee,
      dueDate: item.date,
      repeat: 'none',
      visibility,
    },
    new Date(),
    documentId,
  )

  if (!result.ok) throw new Error(`Task not created: ${result.reason}`)

  return { kind: 'task', id: result.task.id, title: result.task.title }
}

/**
 * A parent approves the reviewed items (S-32): one task, event or bill per item, linked to
 * the document, each with its reminders. The document is claimed first (needs_approval to
 * saved in one update), so a second approve, even a concurrent double tap, creates nothing.
 * ponytail: the records are not in one transaction with the claim; if creating one fails the
 * document goes back to needs_approval and records made before it stay. Pass a transaction
 * through the create services if that ever happens in practice.
 */
export async function approveProposal(
  familyId: string,
  memberId: string,
  documentId: string,
  items: ApproveItem[],
): Promise<ApproveResult> {
  const row = await findVisible(familyId, memberId, documentId)

  if (!row) return { ok: false, error: 'not-found' }

  if (row.document.status !== 'needs_approval') return { ok: false, error: 'not-pending' }

  const members = await db
    .select({ id: familyMembers.id, name: familyMembers.displayName })
    .from(familyMembers)
    .where(eq(familyMembers.familyId, familyId))
  const assignees: (string | undefined)[] = []

  for (const [index, item] of items.entries()) {
    const member = item.assigneeId ? members.find((m) => m.id === item.assigneeId) : undefined

    if (item.assigneeId && !member) return { ok: false, error: 'unknown-assignee', index }

    assignees.push(member?.name)
  }

  const [claimed] = await db
    .update(documents)
    .set({ status: 'saved', proposal: null })
    .where(
      and(
        eq(documents.id, documentId),
        eq(documents.familyId, familyId),
        eq(documents.status, 'needs_approval'),
      ),
    )
    .returning({ id: documents.id })

  if (!claimed) return { ok: false, error: 'not-pending' }

  const visibility = row.document.visibility === 'private' ? 'private' : 'shared'
  const created: CreatedRecord[] = []

  try {
    for (const [index, item] of items.entries()) {
      created.push(
        await createRecord(familyId, memberId, documentId, visibility, item, assignees[index]),
      )
    }
  } catch (error) {
    await db
      .update(documents)
      .set({ status: 'needs_approval', proposal: row.document.proposal })
      .where(and(eq(documents.id, documentId), eq(documents.familyId, familyId)))
    throw error
  }

  return { ok: true, created }
}

/** Reject all: nothing is created and the document stays searchable as `saved`. */
export async function rejectProposal(
  familyId: string,
  memberId: string,
  documentId: string,
): Promise<{ ok: true } | { ok: false; error: 'not-found' | 'not-pending' }> {
  if (!(await findVisible(familyId, memberId, documentId))) return { ok: false, error: 'not-found' }

  const [rejected] = await db
    .update(documents)
    .set({ status: 'saved', proposal: null })
    .where(
      and(
        eq(documents.id, documentId),
        eq(documents.familyId, familyId),
        eq(documents.status, 'needs_approval'),
      ),
    )
    .returning({ id: documents.id })

  return rejected ? { ok: true } : { ok: false, error: 'not-pending' }
}
