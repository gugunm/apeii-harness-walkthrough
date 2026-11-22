import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { requireFamily, type FamilyEnv } from '../../middleware/family-guard'
import { createExpenseSchema, listExpensesSchema } from '@apeii/plugin-expense'
import { createExpense, listExpenses } from './service'

export const expenseRouter = new Hono<FamilyEnv>()

expenseRouter.get(
  '/api/expenses',
  requireFamily(),
  zValidator('query', listExpensesSchema),
  async (c) => {
    return c.json(await listExpenses(c.get('familyId'), c.get('memberId'), c.req.valid('query')))
  },
)

expenseRouter.post(
  '/api/expenses',
  requireFamily(),
  zValidator('json', createExpenseSchema),
  async (c) => {
    return c.json(
      await createExpense(c.get('familyId'), c.get('memberId'), c.req.valid('json')),
      201,
    )
  },
)
