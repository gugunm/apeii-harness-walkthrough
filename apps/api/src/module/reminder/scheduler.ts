import { db, reminders } from '@apeii/db'
import { and, isNull, lte } from 'drizzle-orm'

/**
 * Sends every reminder that is due. One UPDATE claims the rows (sent_at is set in the same
 * statement), so a restart or a second instance never sends the same row twice.
 * Sending is a log line until FCM is wired (4.5); no LLM is involved.
 */
export async function sendDueReminders(now = new Date()) {
  const due = await db
    .update(reminders)
    .set({ sentAt: now })
    .where(and(lte(reminders.fireAt, now), isNull(reminders.sentAt), isNull(reminders.canceledAt)))
    .returning({ id: reminders.id, recipientId: reminders.recipientId, fireAt: reminders.fireAt })

  for (const reminder of due) {
    // Ids only: the reminder text holds family data and stays out of logs.
    console.log(
      `[reminder] ${reminder.id} sent to member ${reminder.recipientId} (due ${reminder.fireAt.toISOString()})`,
    )
  }

  return due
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
