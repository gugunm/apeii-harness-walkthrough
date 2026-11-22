import { z } from 'zod'

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

export const addReminderSchema = z.object({
  /** What to remind about, e.g. "call the dentist". */
  text: z.string().trim().min(1).max(200),
  /** Day to fire, YYYY-MM-DD. */
  date: day,
  /** Time HH:mm in the family's timezone; 08:00 when left out. */
  time: time.optional(),
  /** Display name of the member to remind; defaults to the requester. */
  recipient: z.string().trim().min(1).max(60).optional(),
})

export const listRemindersSchema = z.object({
  /** List reminders that already fired instead of the upcoming ones. */
  history: z.boolean().default(false),
})

export const reminderIdParamSchema = z.object({ id: z.uuid() })

export type AddReminderInput = z.infer<typeof addReminderSchema>
export type ListRemindersInput = z.infer<typeof listRemindersSchema>
