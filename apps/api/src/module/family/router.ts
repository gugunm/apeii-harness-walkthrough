import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import type { MiddlewareHandler } from 'hono'
import { requireFamily, type FamilyEnv } from '../../middleware/family-guard'
import { auth } from '../auth/service'
import { addMemberSchema, createFamilySchema, memberIdParamSchema } from './schema'
import { addMember, createFamily, findFamilyByUserId, listMembers, removeMember } from './service'

type Env = FamilyEnv

const requireSession: MiddlewareHandler<Env> = async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })

  if (!session) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  c.set('userId', session.user.id)
  await next()
}

export const familyRouter = new Hono<Env>()

familyRouter.post(
  '/api/families',
  requireSession,
  zValidator('json', createFamilySchema),
  async (c) => {
    const result = await createFamily(c.get('userId'), c.req.valid('json').name)

    if (!result.ok) {
      return c.json({ error: result.reason }, 409)
    }

    return c.json(result.family, 201)
  },
)

familyRouter.get('/api/families/mine', requireSession, async (c) => {
  const family = await findFamilyByUserId(c.get('userId'))

  if (!family) {
    return c.json({ error: 'not-found' }, 404)
  }

  return c.json(family)
})

familyRouter.post(
  '/api/families/mine/members',
  requireFamily({ parent: true }),
  zValidator('json', addMemberSchema),
  async (c) => {
    const result = await addMember(c.get('familyId'), c.req.valid('json'))

    if (!result.ok) {
      return c.json({ error: result.reason }, result.reason === 'no-account' ? 400 : 409)
    }

    return c.json(result.member, 201)
  },
)

familyRouter.get('/api/families/mine/members', requireFamily(), async (c) => {
  return c.json(await listMembers(c.get('familyId')))
})

familyRouter.delete(
  '/api/families/mine/members/:id',
  requireFamily({ parent: true }),
  zValidator('param', memberIdParamSchema),
  async (c) => {
    const result = await removeMember(c.get('familyId'), c.req.valid('param').id)

    if (!result.ok) {
      return c.json({ error: result.reason }, result.reason === 'not-found' ? 404 : 409)
    }

    return c.json({ ok: true })
  },
)
