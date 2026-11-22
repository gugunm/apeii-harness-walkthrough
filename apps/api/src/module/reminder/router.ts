import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { requireFamily, type FamilyEnv } from '../../middleware/family-guard'
import { reminderIdParamSchema } from '@apeii/plugin-reminder'
import { cancelReminder, listReminders } from './service'

export const reminderRouter = new Hono<FamilyEnv>()

reminderRouter.get('/api/reminders', requireFamily(), async (c) => {
  return c.json(await listReminders(c.get('familyId'), c.get('memberId'), { history: false }))
})

reminderRouter.delete(
  '/api/reminders/:id',
  requireFamily(),
  zValidator('param', reminderIdParamSchema),
  async (c) => {
    const result = await cancelReminder(
      c.get('familyId'),
      c.get('memberId'),
      c.get('role'),
      c.req.valid('param').id,
    )

    if (!result.ok) {
      const status = { 'not-found': 404, forbidden: 403, 'not-plain': 409 }[result.reason]

      return c.json({ error: result.reason }, status as 404 | 403 | 409)
    }

    return c.json({ ok: true })
  },
)
