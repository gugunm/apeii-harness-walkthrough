import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { requireFamily, type FamilyEnv } from '../../middleware/family-guard'
import { createEventSchema, eventIdParamSchema, listEventsSchema } from '@apeii/plugin-event'
import { createEvent, deleteEvent, listEvents } from './service'

export const eventRouter = new Hono<FamilyEnv>()

eventRouter.get(
  '/api/events',
  requireFamily(),
  zValidator('query', listEventsSchema),
  async (c) => {
    return c.json(await listEvents(c.get('familyId'), c.get('memberId'), c.req.valid('query')))
  },
)

eventRouter.post(
  '/api/events',
  requireFamily(),
  zValidator('json', createEventSchema),
  async (c) => {
    const result = await createEvent(c.get('familyId'), c.get('memberId'), c.req.valid('json'))

    if (!result.ok) {
      return c.json({ error: result.reason }, 400)
    }

    return c.json(result.event, 201)
  },
)

eventRouter.delete(
  '/api/events/:id',
  requireFamily(),
  zValidator('param', eventIdParamSchema),
  async (c) => {
    const result = await deleteEvent(
      c.get('familyId'),
      c.get('memberId'),
      c.get('role'),
      c.req.valid('param').id,
    )

    if (!result.ok) {
      return c.json({ error: result.reason }, result.reason === 'not-found' ? 404 : 403)
    }

    return c.json({ ok: true })
  },
)
