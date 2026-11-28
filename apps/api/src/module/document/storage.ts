import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { AwsClient } from 'aws4fetch'

// Uploads go to local disk, or to Cloudflare R2 when R2_* is set (docs/decision/0016).
// A key is `<family_id>/<document_id>.<ext>`, built by the server, never from client input.

/** The local folder (docs/decision/0013): a Docker volume mounts here in production. */
export function uploadDir(): string {
  return path.resolve(process.env.UPLOAD_DIR || 'data/uploads')
}

function r2() {
  const { R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env
  const values = [R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY]

  if (values.every((value) => !value)) return null

  // A half-filled config must not silently put family files on disk.
  if (!R2_ENDPOINT || !R2_BUCKET || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error('R2 storage is partly configured: set all four R2_* variables or none')
  }

  return {
    client: new AwsClient({
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
      service: 's3',
      region: 'auto',
    }),
    bucketUrl: `${R2_ENDPOINT.replace(/\/$/, '')}/${R2_BUCKET}`,
  }
}

// Error messages carry the status only, never the key: it names a family.
async function send(
  store: NonNullable<ReturnType<typeof r2>>,
  key: string,
  init: RequestInit,
): Promise<Response> {
  const response = await store.client.fetch(`${store.bucketUrl}/${key}`, init)

  if (!response.ok) throw new Error(`R2 ${init.method} failed with ${response.status}`)

  return response
}

export async function putFile(
  key: string,
  bytes: Uint8Array<ArrayBuffer>,
  mimeType: string,
): Promise<void> {
  const store = r2()

  if (store) {
    await send(store, key, { method: 'PUT', body: bytes, headers: { 'content-type': mimeType } })
    return
  }

  const absolute = path.join(uploadDir(), key)

  await mkdir(path.dirname(absolute), { recursive: true })
  await writeFile(absolute, bytes)
}

export async function readUpload(key: string): Promise<Buffer<ArrayBuffer>> {
  const store = r2()

  if (!store) return readFile(path.join(uploadDir(), key))

  const response = await send(store, key, { method: 'GET' })

  return Buffer.from(await response.arrayBuffer())
}

/** Deleting a file that is already gone succeeds. */
export async function deleteFile(key: string): Promise<void> {
  const store = r2()

  if (store) {
    await send(store, key, { method: 'DELETE' })
    return
  }

  await rm(path.join(uploadDir(), key), { force: true })
}
