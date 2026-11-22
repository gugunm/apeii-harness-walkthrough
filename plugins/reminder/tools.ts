import { createTool, type PluginCaller } from '@apeii/plugins-client'
import { addReminderSchema, listRemindersSchema } from './schema'
import type { ReminderService } from './contract'

/** Reminder tools for one chat. They close over the caller's family and member, never over model input; the host provides the service. */
export function createTools({ familyId, memberId }: PluginCaller, service: ReminderService) {
  const addReminderTool = createTool({
    name: 'add_reminder',
    description:
      'Set a reminder that pushes a notification to the phone at a day and time. date is YYYY-MM-DD and time is HH:mm (family timezone); work both out from the current date and time in the run context, for example "in 2 minutes" is the clock time two minutes from now. With no time it fires at 08:00. recipient is a family member name (default: the requester). A reminder in the past is rejected (in-past): ask for a new time. For a repeating bill use add_bill, for a task with a due date use add_task, for an event use add_event. Never create an event or task as a substitute for a reminder at a time.',
    inputSchema: addReminderSchema,
    execute: async (input) => {
      const result = await service.addReminder(familyId, memberId, input)

      return result.ok ? result.reminder : result
    },
  })

  const listRemindersTool = createTool({
    name: 'list_reminders',
    description:
      'List upcoming reminders of the family, soonest first, with text, date, time and who gets each. Set history to true to list the ones that already fired instead.',
    inputSchema: listRemindersSchema,
    execute: (input) => service.listReminders(familyId, memberId, input),
  })

  return [addReminderTool, listRemindersTool]
}
