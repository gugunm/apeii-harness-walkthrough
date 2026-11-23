import { Hono } from 'hono'
import { requireFamily, type FamilyEnv } from '../../middleware/family-guard'
import { createToken, getTokenStatus, revokeToken } from './service'

// One token per family; only a parent can see, issue or revoke it (S-50).
export const mcpTokenRouter = new Hono<FamilyEnv>()

mcpTokenRouter.get('/api/mcp-token', requireFamily({ parent: true }), async (c) =>
  c.json(await getTokenStatus(c.get('familyId'))),
)

mcpTokenRouter.post('/api/mcp-token', requireFamily({ parent: true }), async (c) =>
  c.json({ token: await createToken(c.get('familyId'), c.get('memberId')) }, 201),
)

mcpTokenRouter.delete('/api/mcp-token', requireFamily({ parent: true }), async (c) => {
  await revokeToken(c.get('familyId'))

  return c.body(null, 204)
})
