import { db, familyMembers, reminders } from '@apeii/db'
import { and, eq, isNull } from 'drizzle-orm'
import { zonedInstant } from '../family/service'

const REMINDER_HOUR = 8

/** Adds days to a YYYY-MM-DD string. */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

/** 08:00 on `day` in the family's timezone, as an instant. */
export function reminderTime(day: string, timezone: string): Date {
  return zonedInstant(day, `${String(REMINDER_HOUR).padStart(2, '0')}:00`, timezone)
}

/** The member, or every parent when the member has no login (see user stories, Conventions). */
export async function reminderRecipients(familyId: string, memberId: string): Promise<string[]> {
  const [member] = await db
    .select({ userId: familyMembers.userId })
    .from(familyMembers)
    .where(and(eq(familyMembers.id, memberId), eq(familyMembers.familyId, familyId)))
    .limit(1)

  if (member?.userId) {
    return [memberId]
  }

  const parents = await db
    .select({ id: familyMembers.id })
    .from(familyMembers)
    .where(and(eq(familyMembers.familyId, familyId), eq(familyMembers.role, 'parent')))

  return parents.map((p) => p.id)
}

type BillPeriod = {
  familyId: string
  billId: string
  name: string
  amountLabel: string
  /** Due date of the period, YYYY-MM-DD. */
  period: string
  payerId: string
  createdBy: string
  timezone: string
}

/** Default reminder rule: 08:00 three days before the due date and on it. Past times are skipped. */
export async function createBillReminders(bill: BillPeriod, now = new Date()): Promise<void> {
  const due = bill.period
  const plan = [
    {
      day: addDays(due, -3),
      text: `${bill.name} bill due in 3 days (${due}) · ${bill.amountLabel}`,
    },
    { day: due, text: `${bill.name} bill is due today · ${bill.amountLabel}` },
  ]
  const recipients = await reminderRecipients(bill.familyId, bill.payerId)
  const rows = plan.flatMap(({ day, text }) =>
    recipients.map((recipientId) => ({
      familyId: bill.familyId,
      billId: bill.billId,
      text,
      fireAt: reminderTime(day, bill.timezone),
      recipientId,
      createdBy: bill.createdBy,
    })),
  )
  const upcoming = rows.filter((r) => r.fireAt > now)

  if (upcoming.length > 0) {
    await db.insert(reminders).values(upcoming)
  }
}

type EventDay = {
  familyId: string
  eventId: string
  title: string
  /** First day of the event, YYYY-MM-DD. */
  day: string
  /** HH:mm, null for an all-day event. */
  time: string | null
  /** The attendee, or the creator when there is none. */
  attendeeId: string
  createdBy: string
  timezone: string
}

/** One reminder at 08:00 on the event's first day, to the attendee (parents when they have no login). */
export async function createEventReminder(event: EventDay, now = new Date()): Promise<void> {
  const fireAt = reminderTime(event.day, event.timezone)

  if (fireAt <= now) return

  const text = event.time
    ? `${event.title} today at ${event.time}`
    : `${event.title} today (all day)`
  const recipients = await reminderRecipients(event.familyId, event.attendeeId)

  if (recipients.length > 0) {
    await db.insert(reminders).values(
      recipients.map((recipientId) => ({
        familyId: event.familyId,
        eventId: event.eventId,
        text,
        fireAt,
        recipientId,
        createdBy: event.createdBy,
      })),
    )
  }
}

/** Cancels a bill's unsent reminders (the bill's current period was paid). */
export async function cancelBillReminders(familyId: string, billId: string, now = new Date()) {
  await db
    .update(reminders)
    .set({ canceledAt: now })
    .where(
      and(
        eq(reminders.familyId, familyId),
        eq(reminders.billId, billId),
        isNull(reminders.sentAt),
        isNull(reminders.canceledAt),
      ),
    )
}
