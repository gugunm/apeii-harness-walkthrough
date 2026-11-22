import { z } from 'zod'

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

export const createEventSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    /** First day, YYYY-MM-DD. */
    date: day,
    /** Start time HH:mm; leave out for an all-day event. */
    time: time.optional(),
    /** Last day of a multi-day event; defaults to `date`. */
    endDate: day.optional(),
    /** End time HH:mm, only for a timed event. */
    endTime: time.optional(),
    location: z.string().trim().min(1).max(100).optional(),
    /** Display name of a family member (who goes). */
    attendee: z.string().trim().min(1).max(60).optional(),
    visibility: z.enum(['shared', 'private']).default('shared'),
  })
  .refine((v) => !v.endTime || v.time !== undefined, { message: 'endTime needs time' })
  .refine((v) => !(v.time && v.endDate && !v.endTime), {
    message: 'a timed event with endDate needs endTime',
  })

export const listEventsSchema = z
  .object({
    from: day.optional(),
    to: day.optional(),
    attendee: z.string().trim().min(1).max(60).optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { message: 'from must not be after to' })

export const eventIdParamSchema = z.object({ id: z.uuid() })

export type CreateEventInput = z.infer<typeof createEventSchema>
export type ListEventsInput = z.infer<typeof listEventsSchema>
