import type { AddReminderInput, ListRemindersInput } from './schema'

/** What the host app must provide for the reminder tools. The tools never touch data themselves. */
export type ReminderService = {
  addReminder(
    familyId: string,
    memberId: string,
    input: AddReminderInput,
  ): Promise<{ ok: true; reminder: unknown } | ({ ok: false } & Record<string, unknown>)>
  listReminders(familyId: string, memberId: string, input: ListRemindersInput): Promise<unknown>
}
