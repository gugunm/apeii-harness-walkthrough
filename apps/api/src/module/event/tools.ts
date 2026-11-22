import { createTool } from '@apeii/agents'
import { createEventSchema, listEventsSchema } from './schema'
import { createEvent, listEvents } from './service'

/** Event tools for one chat. They close over the caller's family and member, never over model input. */
export function eventTools(familyId: string, memberId: string) {
  const addEvent = createTool({
    name: 'add_event',
    description:
      'Add an event (school trip, appointment). date is YYYY-MM-DD (infer the year from today in the run context). Leave time out for an all-day event; give time (HH:mm) for a timed one, plus endTime if known. endDate is the last day of a multi-day event. attendee is the display name of the family member who goes. If it returns unknown-attendee, tell the user and offer the member names it lists.',
    inputSchema: createEventSchema,
    execute: async (input) => {
      const result = await createEvent(familyId, memberId, input)

      return result.ok ? result.event : result
    },
  })

  const listEventsTool = createTool({
    name: 'list_events',
    description:
      'List upcoming events, soonest first. Without from it starts today. Optional filters: from and to (YYYY-MM-DD, inclusive) and attendee (member display name). Work out dates like "this week" from today in the run context.',
    inputSchema: listEventsSchema,
    execute: (input) => listEvents(familyId, memberId, input),
  })

  return [addEvent, listEventsTool]
}
