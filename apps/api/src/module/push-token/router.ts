import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { requireFamily, type FamilyEnv } from '../../middleware/family-guard'
import { registerTokenSchema, removeTokenSchema } from './schema'
import { registerToken, removeToken } from './service'

export const pushTokenRouter = new Hono<FamilyEnv>()

pushTokenRouter.put(
  '/api/push-tokens',
  requireFamily(),
  zValidator('json', registerTokenSchema),
  async (c) => {
    const { token, platform } = c.req.valid('json')

    await registerToken(c.get('familyId'), c.get('memberId'), token, platform)

    return c.body(null, 204)
  },
)

pushTokenRouter.delete(
  '/api/push-tokens',
  requireFamily(),
  zValidator('json', removeTokenSchema),
  async (c) => {
    await removeToken(c.get('familyId'), c.get('memberId'), c.req.valid('json').token)

    return c.body(null, 204)
  },
)
