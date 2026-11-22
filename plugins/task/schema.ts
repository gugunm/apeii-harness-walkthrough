import { z } from 'zod'

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const weekdays = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    /** Display name of the family member who does it; defaults to the requester. */
    assignee: z.string().trim().min(1).max(60).optional(),
    /** Due day YYYY-MM-DD. A repeating task without one starts at its next occurrence. */
    dueDate: day.optional(),
    repeat: z.enum(['none', 'daily', 'weekly', 'monthly']).default('none'),
    /** Required for weekly. */
    weekday: z.enum(weekdays).optional(),
    /** Day of the month 1-31, required for monthly. */
    monthDay: z.number().int().min(1).max(31).optional(),
    visibility: z.enum(['shared', 'private']).default('shared'),
  })
  .refine((v) => v.repeat !== 'weekly' || v.weekday !== undefined, {
    message: 'weekly needs weekday',
  })
  .refine((v) => v.repeat !== 'monthly' || v.monthDay !== undefined, {
    message: 'monthly needs monthDay',
  })

export const listTasksSchema = z
  .object({
    status: z.enum(['open', 'done']).default('open'),
    assignee: z.string().trim().min(1).max(60).optional(),
    /** Due date range, inclusive. */
    from: day.optional(),
    to: day.optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { message: 'from must not be after to' })

export const taskIdParamSchema = z.object({ id: z.uuid() })

export type CreateTaskInput = z.infer<typeof createTaskSchema>
export type ListTasksInput = z.infer<typeof listTasksSchema>
export { weekdays }
