import type { MiddlewareHandler } from 'hono'
import { auth } from '../module/auth/service'
import { findMembershipByUserId } from '../module/family/service'

export type FamilyEnv = {
  Variables: {
    userId: string
    familyId: string
    memberId: string
    role: string
  }
}

type FamilyGuardOptions = {
  parent?: boolean
}

export function requireFamily(options?: FamilyGuardOptions): MiddlewareHandler<FamilyEnv> {
  return async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers })

    if (!session) {
      return c.json({ error: 'unauthorized' }, 401)
    }

    c.set('userId', session.user.id)

    const membership = await findMembershipByUserId(session.user.id)

    if (!membership) {
      return c.json({ error: 'not-found' }, 404)
    }

    if (options?.parent && membership.role !== 'parent') {
      return c.json({ error: 'forbidden' }, 403)
    }

    c.set('familyId', membership.familyId)
    c.set('memberId', membership.id)
    c.set('role', membership.role)
    await next()
  }
}
