import { apiFetch, apiUrl, ApiError } from '../api/client'
import { readToken } from '../api/session'

export type UploadedDocument = {
  id: string
  title: string
  status: string
}

export function uploadDocument(file: Blob, name: string): Promise<UploadedDocument> {
  const form = new FormData()

  form.set('file', file, name)

  return apiFetch<UploadedDocument>('/api/documents', { method: 'POST', body: form })
}

export type ProposalItem = {
  kind: 'task' | 'bill' | 'event' | 'expense'
  title: string
  date?: string | null
  amount?: number | null
  deadline?: string | null
}

export type DocumentStatus = 'processing' | 'saved' | 'needs_approval' | 'failed'

export type DocumentView = {
  id: string
  title: string
  docType: string
  docDate: string | null
  status: DocumentStatus
  failedStep: string | null
  proposal: { items: ProposalItem[] } | null
  uploader: string
  createdAt: string
}

/** A reviewed item sent on approve; assigneeId left out means the approving parent. */
export type ApproveItem = {
  kind: 'task' | 'bill' | 'event'
  title: string
  date?: string
  amount?: number
  assigneeId?: string
}

export function getDocument(id: string): Promise<DocumentView> {
  return apiFetch<DocumentView>(`/api/documents/${id}`)
}

export function approveDocument(id: string, items: ApproveItem[]): Promise<{ created: unknown[] }> {
  return apiFetch(`/api/documents/${id}/approve`, { method: 'POST', body: { items } })
}

export function rejectDocument(id: string): Promise<void> {
  return apiFetch(`/api/documents/${id}/reject`, { method: 'POST' })
}

export type DocumentDetail = DocumentView & {
  text: string | null
  hasFile: boolean
  created: { kind: 'task' | 'event' | 'bill' | 'expense'; title: string }[]
}

export function listDocuments(): Promise<DocumentView[]> {
  return apiFetch<DocumentView[]>('/api/documents')
}

export function getDocumentDetail(id: string): Promise<DocumentDetail> {
  return apiFetch<DocumentDetail>(`/api/documents/${id}`)
}

export function deleteDocument(id: string): Promise<void> {
  return apiFetch(`/api/documents/${id}`, { method: 'DELETE' })
}

export function retryDocument(id: string): Promise<void> {
  return apiFetch(`/api/documents/${id}/retry`, { method: 'POST' })
}

/** The photo as an object URL (an <img> cannot send the bearer token). Revoke it when done. */
export async function documentPhotoUrl(id: string): Promise<string> {
  const token = await readToken()
  const response = await fetch(apiUrl(`/api/documents/${id}/file`), {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })

  if (!response.ok) throw new ApiError(response.status, 'error')

  return URL.createObjectURL(await response.blob())
}

/** "5 Dec" from YYYY-MM-DD. */
export function shortDay(day: string): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** The proposal items that wait for a parent (expenses were saved at upload). */
export function pendingItems(doc: DocumentView): ProposalItem[] {
  return doc.proposal?.items.filter((item) => item.kind !== 'expense') ?? []
}
