import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deleteFile, putFile, readUpload } from './storage'

const bytes = new Uint8Array([0xff, 0xd8, 0xff])

function useR2() {
  vi.stubEnv('R2_ENDPOINT', 'https://account.r2.cloudflarestorage.com')
  vi.stubEnv('R2_BUCKET', 'uploads')
  vi.stubEnv('R2_ACCESS_KEY_ID', 'key-id')
  vi.stubEnv('R2_SECRET_ACCESS_KEY', 'secret')
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('upload storage', () => {
  it('uses local disk without R2 settings', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'storage-'))
    vi.stubEnv('UPLOAD_DIR', root)

    await putFile('family/doc.jpg', bytes, 'image/jpeg')
    expect(new Uint8Array(await readUpload('family/doc.jpg'))).toEqual(bytes)

    await deleteFile('family/doc.jpg')
    await expect(readUpload('family/doc.jpg')).rejects.toThrow()
    await rm(root, { recursive: true, force: true })
  })

  it('sends signed requests to the bucket', async () => {
    useR2()
    const fetch = vi.fn(async (_request: Request) => new Response(bytes))
    vi.stubGlobal('fetch', fetch)

    await putFile('family/doc.jpg', bytes, 'image/jpeg')
    expect(new Uint8Array(await readUpload('family/doc.jpg'))).toEqual(bytes)
    await deleteFile('family/doc.jpg')

    const requests = fetch.mock.calls.map(([request]) => request)

    expect(requests.map((request) => request.method)).toEqual(['PUT', 'GET', 'DELETE'])

    for (const request of requests) {
      expect(request.url).toBe('https://account.r2.cloudflarestorage.com/uploads/family/doc.jpg')
      expect(request.headers.get('authorization')).toContain('AWS4-HMAC-SHA256')
    }
  })

  it('refuses a partial R2 configuration', async () => {
    vi.stubEnv('R2_BUCKET', 'uploads')

    await expect(putFile('family/doc.jpg', bytes, 'image/jpeg')).rejects.toThrow('partly')
  })

  it('fails with the status only', async () => {
    useR2()
    vi.stubGlobal('fetch', async () => new Response('denied', { status: 403 }))

    await expect(readUpload('family/doc.jpg')).rejects.toThrow(/^R2 GET failed with 403$/)
  })
})
