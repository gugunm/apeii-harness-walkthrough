import { createTool, type PluginCaller } from '@apeii/plugins-client'
import { createEventSchema, listEventsSchema } from './schema'
import type { EventService } from './contract'

/** Event tools for one chat. They close over the caller's family and member, never over model input; the host provides the service. */
export function createTools({ familyId, memberId }: PluginCaller, service: EventService) {
  const addEvent = createTool({
    name: 'add_event',
    description:
      'Add an event (school trip, appointment). date is YYYY-MM-DD (infer the year from today in the run context). Leave time out for an all-day event; give time (HH:mm) for a timed one, plus endTime if known. endDate is the last day of a multi-day event. attendee is the display name of the family member who goes. If it returns unknown-attendee, tell the user and offer the member names it lists.',
    inputSchema: createEventSchema,
    execute: async (input) => {
      const result = await service.createEvent(familyId, memberId, input)

      return result.ok ? result.event : result
    },
  })

  const listEventsTool = createTool({
    name: 'list_events',
    description:
      'List upcoming events, soonest first. Without from it starts today. Optional filters: from and to (YYYY-MM-DD, inclusive) and attendee (member display name). Work out dates like "this week" from today in the run context.',
    inputSchema: listEventsSchema,
    execute: (input) => service.listEvents(familyId, memberId, input),
  })

  return [addEvent, listEventsTool]
}
