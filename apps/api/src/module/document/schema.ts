import { z } from 'zod'

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const title = z.string().trim().min(1).max(100)
// Default (left out): the approving parent.
const assigneeId = z.uuid().optional()

/** One reviewed proposal item (M1). Each kind requires what its record needs. */
export const approveItemSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('task'),
    title,
    assigneeId,
    // Due day.
    date: day.optional(),
    amount: z.number().int().positive().optional(),
  }),
  z.object({ kind: z.literal('event'), title, assigneeId, date: day }),
  z.object({
    kind: z.literal('bill'),
    title,
    assigneeId,
    date: day,
    amount: z.number().int().positive(),
  }),
])

export const approveSchema = z.object({ items: z.array(approveItemSchema).min(1).max(20) })

export const documentIdParamSchema = z.object({ id: z.uuid() })

export type ApproveItem = z.infer<typeof approveItemSchema>
