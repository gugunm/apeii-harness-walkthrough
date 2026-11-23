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
