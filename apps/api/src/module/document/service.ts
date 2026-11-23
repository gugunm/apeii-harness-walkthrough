import { randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { db, documents } from '@apeii/db'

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
