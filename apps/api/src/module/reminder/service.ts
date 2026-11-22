import { bills, db, events, familyMembers, reminders, tasks } from '@apeii/db'
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, or } from 'drizzle-orm'
import {
  addDays,
  dayIn,
  familyTimezone,
  findMemberByName,
  timeIn,
  zonedInstant,
} from '../family/service'
import type { AddReminderInput, ListRemindersInput } from '@apeii/plugin-reminder'

const REMINDER_HOUR = 8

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

type DayReminder = {
  familyId: string
  /** The row this reminder belongs to: an event or a task. */
  eventId?: string
  taskId?: string
  text: string
  /** The day it fires, YYYY-MM-DD, at 08:00 in the family timezone. */
  day: string
  /** The person it is for; parents get it instead when they have no login. */
  attendeeId: string
  createdBy: string
  timezone: string
}

/** One reminder at 08:00 on a day (an event's first day, a task's due date). Past times are skipped. */
export async function createDayReminder(reminder: DayReminder, now = new Date()): Promise<void> {
  const fireAt = reminderTime(reminder.day, reminder.timezone)

  if (fireAt <= now) return

  const recipients = await reminderRecipients(reminder.familyId, reminder.attendeeId)

  if (recipients.length > 0) {
    await db.insert(reminders).values(
      recipients.map((recipientId) => ({
        familyId: reminder.familyId,
        eventId: reminder.eventId,
        taskId: reminder.taskId,
        text: reminder.text,
        fireAt,
        recipientId,
        createdBy: reminder.createdBy,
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

/** Cancels a task's unsent reminders (the task was completed). */
export async function cancelTaskReminders(familyId: string, taskId: string, now = new Date()) {
  await db
    .update(reminders)
    .set({ canceledAt: now })
    .where(
      and(
        eq(reminders.familyId, familyId),
        eq(reminders.taskId, taskId),
        isNull(reminders.sentAt),
        isNull(reminders.canceledAt),
      ),
    )
}

export type ReminderView = {
  /** Id of the first row of the reminder; pass it to `cancelReminder`. */
  id: string
  text: string
  date: string
  time: string
  recipients: string[]
  /** What it belongs to; null for a plain reminder. */
  source: 'bill' | 'event' | 'task' | null
  /** Id of that bill, event or task; null for a plain reminder. */
  sourceId: string | null
}

export type AddReminderResult =
  | { ok: true; reminder: ReminderView }
  | { ok: false; reason: 'in-past' }
  | { ok: false; reason: 'unknown-recipient'; members: string[] }
  | { ok: false; reason: 'ambiguous-recipient'; candidates: string[] }

/** A plain reminder (no bill, event or task) at a day and time, for the member or the one named. */
export async function addReminder(
  familyId: string,
  memberId: string,
  input: AddReminderInput,
  now = new Date(),
): Promise<AddReminderResult> {
  const timezone = await familyTimezone(familyId)
  const fireAt = zonedInstant(input.date, input.time ?? '08:00', timezone)

  if (fireAt <= now) return { ok: false, reason: 'in-past' }

  let targetId = memberId

  if (input.recipient) {
    const match = await findMemberByName(familyId, input.recipient)

    if (match.status === 'unknown') {
      return { ok: false, reason: 'unknown-recipient', members: match.members }
    }

    if (match.status === 'ambiguous') {
      return { ok: false, reason: 'ambiguous-recipient', candidates: match.candidates }
    }

    targetId = match.id
  }

  const recipientIds = await reminderRecipients(familyId, targetId)

  const inserted = await db
    .insert(reminders)
    .values(
      recipientIds.map((recipientId) => ({
        familyId,
        text: input.text,
        fireAt,
        recipientId,
        createdBy: memberId,
      })),
    )
    .returning({ id: reminders.id })

  const names = await db
    .select({ id: familyMembers.id, name: familyMembers.displayName })
    .from(familyMembers)
    .where(eq(familyMembers.familyId, familyId))
  const nameOf = new Map(names.map((n) => [n.id, n.name]))

  return {
    ok: true,
    reminder: {
      id: inserted[0].id,
      text: input.text,
      date: dayIn(timezone, fireAt),
      time: timeIn(timezone, fireAt),
      recipients: recipientIds.map((id) => nameOf.get(id) ?? '?'),
      source: null,
      sourceId: null,
    },
  }
}

function sourceOf(row: { billId: string | null; eventId: string | null; taskId: string | null }) {
  if (row.billId) return 'bill'

  if (row.eventId) return 'event'

  return row.taskId ? 'task' : null
}

/**
 * Upcoming reminders of the family, soonest first (or those already sent, newest first).
 * A reminder of someone else's private bill, event or task is left out; plain ones are shared.
 */
export async function listReminders(
  familyId: string,
  memberId: string,
  input: ListRemindersInput,
  now = new Date(),
): Promise<ReminderView[]> {
  const timezone = await familyTimezone(familyId)
  const rows = await db
    .select({
      id: reminders.id,
      text: reminders.text,
      fireAt: reminders.fireAt,
      billId: reminders.billId,
      eventId: reminders.eventId,
      taskId: reminders.taskId,
      recipient: familyMembers.displayName,
    })
    .from(reminders)
    .innerJoin(familyMembers, eq(familyMembers.id, reminders.recipientId))
    .leftJoin(bills, eq(bills.id, reminders.billId))
    .leftJoin(events, eq(events.id, reminders.eventId))
    .leftJoin(tasks, eq(tasks.id, reminders.taskId))
    .where(
      and(
        eq(reminders.familyId, familyId),
        input.history
          ? isNotNull(reminders.sentAt)
          : and(gt(reminders.fireAt, now), isNull(reminders.sentAt), isNull(reminders.canceledAt)),
        or(isNull(reminders.billId), eq(bills.visibility, 'shared'), eq(bills.createdBy, memberId)),
        or(
          isNull(reminders.eventId),
          eq(events.visibility, 'shared'),
          eq(events.createdBy, memberId),
        ),
        or(isNull(reminders.taskId), eq(tasks.visibility, 'shared'), eq(tasks.createdBy, memberId)),
      ),
    )
    .orderBy(input.history ? desc(reminders.fireAt) : asc(reminders.fireAt))
    .limit(100)

  // One row per recipient in the table; one entry per reminder in the answer.
  const grouped = new Map<string, ReminderView>()

  for (const row of rows) {
    const key = `${row.fireAt.toISOString()}|${row.text}|${row.billId}|${row.eventId}|${row.taskId}`
    const existing = grouped.get(key)

    if (existing) {
      existing.recipients.push(row.recipient)
    } else {
      grouped.set(key, {
        id: row.id,
        text: row.text,
        date: dayIn(timezone, row.fireAt),
        time: timeIn(timezone, row.fireAt),
        recipients: [row.recipient],
        source: sourceOf(row),
        sourceId: row.billId ?? row.eventId ?? row.taskId,
      })
    }
  }

  return [...grouped.values()].slice(0, 50)
}

export type CancelReminderResult =
  | { ok: true }
  | { ok: false; reason: 'not-found' | 'forbidden' | 'not-plain' }

/**
 * Cancels a plain reminder that has not fired yet, for every recipient it was set for. Only its
 * creator or a parent may. A bill, event or task reminder goes away with its item, not on its own.
 */
export async function cancelReminder(
  familyId: string,
  memberId: string,
  role: string,
  reminderId: string,
  now = new Date(),
): Promise<CancelReminderResult> {
  const [row] = await db
    .select()
    .from(reminders)
    .where(
      and(
        eq(reminders.id, reminderId),
        eq(reminders.familyId, familyId),
        isNull(reminders.sentAt),
        isNull(reminders.canceledAt),
      ),
    )
    .limit(1)

  if (!row) return { ok: false, reason: 'not-found' }

  if (row.billId || row.eventId || row.taskId) return { ok: false, reason: 'not-plain' }

  if (row.createdBy !== memberId && role !== 'parent') return { ok: false, reason: 'forbidden' }

  // The same reminder for every recipient. Compared in JS at millisecond precision, because the
  // column holds microseconds while a Date does not.
  const siblings = await db
    .select({ id: reminders.id, fireAt: reminders.fireAt })
    .from(reminders)
    .where(
      and(
        eq(reminders.familyId, familyId),
        eq(reminders.text, row.text),
        eq(reminders.createdBy, row.createdBy),
        isNull(reminders.billId),
        isNull(reminders.eventId),
        isNull(reminders.taskId),
        isNull(reminders.sentAt),
        isNull(reminders.canceledAt),
      ),
    )
  const ids = siblings
    .filter((r) => Math.floor(r.fireAt.getTime()) === Math.floor(row.fireAt.getTime()))
    .map((r) => r.id)

  await db
    .update(reminders)
    .set({ canceledAt: now })
    .where(and(eq(reminders.familyId, familyId), inArray(reminders.id, [row.id, ...ids])))

  return { ok: true }
}
