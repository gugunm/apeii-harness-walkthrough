import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { requireFamily, type FamilyEnv } from '../../middleware/family-guard'
import { billIdParamSchema, createBillSchema, payBillSchema } from '@apeii/plugin-bill'
import { createBill, listBills, payBill } from './service'

export const billRouter = new Hono<FamilyEnv>()

billRouter.get('/api/bills', requireFamily(), async (c) => {
  return c.json(await listBills(c.get('familyId'), c.get('memberId')))
})

billRouter.post('/api/bills', requireFamily(), zValidator('json', createBillSchema), async (c) => {
  return c.json(await createBill(c.get('familyId'), c.get('memberId'), c.req.valid('json')), 201)
})

billRouter.post(
  '/api/bills/:id/pay',
  requireFamily(),
  zValidator('param', billIdParamSchema),
  zValidator('json', payBillSchema),
  async (c) => {
    const result = await payBill(
      c.get('familyId'),
      c.get('memberId'),
      c.req.valid('param').id,
      c.req.valid('json').amount,
    )

    if (!result.ok) {
      return c.json({ error: result.reason }, result.reason === 'not-found' ? 404 : 409)
    }

    return c.json(result.bill)
  },
)
