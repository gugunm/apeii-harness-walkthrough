import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { requireFamily, type FamilyEnv } from '../../middleware/family-guard'
import { sendMessageSchema } from './schema'
import { getHistory, sendMessage } from './service'

export const chatRouter = new Hono<FamilyEnv>()

chatRouter.get('/api/chat/messages', requireFamily(), async (c) => {
  return c.json(await getHistory(c.get('familyId'), c.get('userId')))
})

chatRouter.post(
  '/api/chat/messages',
  requireFamily(),
  zValidator('json', sendMessageSchema),
  async (c) => {
    try {
      return c.json(
        await sendMessage(
          c.get('familyId'),
          c.get('memberId'),
          c.get('userId'),
          c.req.valid('json').message,
        ),
      )
    } catch (error) {
      console.error('agent run failed', error)
      return c.json({ error: 'agent-failed' }, 502)
    }
  },
)
