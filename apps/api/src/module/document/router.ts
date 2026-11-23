import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { requireFamily, type FamilyEnv } from '../../middleware/family-guard'
import { processDocument } from './intake'
import { approveSchema, documentIdParamSchema } from './schema'
import {
  approveProposal,
  getDocument,
  MAX_UPLOAD_BYTES,
  rejectProposal,
  saveUpload,
} from './service'

export const documentRouter = new Hono<FamilyEnv>()

// Auth first, then the size cap, so an unauthenticated caller's body is never read.
documentRouter.post(
  '/api/documents',
  requireFamily(),
  // Room for the multipart envelope around a 10 MB file; saveUpload checks the file itself.
  bodyLimit({
    maxSize: MAX_UPLOAD_BYTES + 64 * 1024,
    onError: (c) => c.json({ error: 'too-large' }, 413),
  }),
  async (c) => {
    const body = await c.req.parseBody().catch(() => null)
    const file = body?.file

    if (!(file instanceof File)) return c.json({ error: 'file-required' }, 400)

    const result = await saveUpload(c.get('familyId'), c.get('memberId'), file)

    if (!result.ok) return c.json({ error: result.error }, result.error === 'too-large' ? 413 : 400)

    // The steps run after the response: the phone sees the upload at once, the status follows.
    void processDocument(result.document.id)

    return c.json(result.document, 201)
  },
)

documentRouter.get(
  '/api/documents/:id',
  requireFamily(),
  zValidator('param', documentIdParamSchema),
  async (c) => {
    const document = await getDocument(
      c.get('familyId'),
      c.get('memberId'),
      c.req.valid('param').id,
    )

    return document ? c.json(document) : c.json({ error: 'not-found' }, 404)
  },
)

const errorStatus = { 'not-found': 404, 'not-pending': 409, 'unknown-assignee': 400 } as const

documentRouter.post(
  '/api/documents/:id/approve',
  requireFamily({ parent: true }),
  zValidator('param', documentIdParamSchema),
  zValidator('json', approveSchema),
  async (c) => {
    const result = await approveProposal(
      c.get('familyId'),
      c.get('memberId'),
      c.req.valid('param').id,
      c.req.valid('json').items,
    )

    if (!result.ok) return c.json(result, errorStatus[result.error])

    return c.json({ created: result.created })
  },
)

documentRouter.post(
  '/api/documents/:id/reject',
  requireFamily({ parent: true }),
  zValidator('param', documentIdParamSchema),
  async (c) => {
    const result = await rejectProposal(
      c.get('familyId'),
      c.get('memberId'),
      c.req.valid('param').id,
    )

    return result.ok ? c.body(null, 204) : c.json(result, errorStatus[result.error])
  },
)
