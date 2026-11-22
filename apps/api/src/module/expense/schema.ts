import { z } from 'zod'

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const createExpenseSchema = z.object({
  amount: z.number().int().positive(),
  spentOn: day.optional(),
  category: z.string().trim().min(1).max(60).optional(),
  note: z.string().trim().min(1).max(200).optional(),
  visibility: z.enum(['shared', 'private']).default('shared'),
})

export const listExpensesSchema = z
  .object({
    from: day.optional(),
    to: day.optional(),
    category: z.string().trim().min(1).max(60).optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { message: 'from must not be after to' })

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>
export type ListExpensesInput = z.infer<typeof listExpensesSchema>
