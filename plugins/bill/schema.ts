import { z } from 'zod'

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const createBillSchema = z
  .object({
    name: z.string().min(1).max(100),
    amount: z.number().int().positive(),
    repeat: z.enum(['once', 'monthly']),
    dueDay: z.number().int().min(1).max(31).optional(),
    dueDate: day.optional(),
    visibility: z.enum(['shared', 'private']).default('shared'),
  })
  .refine((v) => (v.repeat === 'monthly' ? v.dueDay !== undefined : v.dueDate !== undefined), {
    message: 'monthly needs dueDay, once needs dueDate',
  })

export const payBillSchema = z.object({
  amount: z.number().int().positive().optional(),
})

export const billIdParamSchema = z.object({ id: z.uuid() })

export type CreateBillInput = z.infer<typeof createBillSchema>
