import { db, reminders } from '@apeii/db'
import { and, isNull, lte } from 'drizzle-orm'
import { pushToMember } from './push'

/**
 * Sends every reminder that is due. One UPDATE claims the rows (sent_at is set in the same
 * statement), so a restart or a second instance never sends the same row twice.
 * Each claimed row is pushed through FCM to the recipient's devices; no LLM is involved.
 * ponytail: claim then send, so a failed send is not retried. Add a retry state if that bites.
 */
export async function sendDueReminders(now = new Date()) {
  const due = await db
    .update(reminders)
    .set({ sentAt: now })
    .where(and(lte(reminders.fireAt, now), isNull(reminders.sentAt), isNull(reminders.canceledAt)))
    .returning({
      id: reminders.id,
      familyId: reminders.familyId,
      recipientId: reminders.recipientId,
      billId: reminders.billId,
      eventId: reminders.eventId,
      taskId: reminders.taskId,
      text: reminders.text,
      fireAt: reminders.fireAt,
    })

  for (const reminder of due) {
    let devices = 0

    try {
      devices = await pushToMember(reminder.familyId, reminder.recipientId, {
        body: reminder.text,
        data: reminderData(reminder),
      })
    } catch (error) {
      console.error(`[reminder] ${reminder.id} push failed`, error)
    }

    // Ids only: the reminder text holds family data and stays out of logs.
    console.log(
      `[reminder] ${reminder.id} sent to member ${reminder.recipientId}, ${devices} device(s) (due ${reminder.fireAt.toISOString()})`,
    )
  }

  return due
}

/** What the app needs to open the right detail page when the notification is tapped. */
function reminderData(reminder: {
  billId: string | null
  eventId: string | null
  taskId: string | null
}): Record<string, string> {
  if (reminder.billId) return { billId: reminder.billId }

  if (reminder.eventId) return { eventId: reminder.eventId }

  if (reminder.taskId) return { taskId: reminder.taskId }

  return {}
}

/** Runs once at start (catches up after a restart), then every minute. */
export function startReminderScheduler() {
  let running = false

  async function tick() {
    if (running) return

    running = true

    try {
      await sendDueReminders()
    } catch (error) {
      console.error('[reminder] scheduler tick failed', error)
    } finally {
      running = false
    }
  }

  void tick()

  return setInterval(tick, 60_000)
}
