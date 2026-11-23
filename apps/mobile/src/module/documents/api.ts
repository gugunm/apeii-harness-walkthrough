import { apiFetch } from '../api/client'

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
