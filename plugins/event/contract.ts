import type { CreateEventInput, ListEventsInput } from './schema'

/** What the host app must provide for the event tools. The tools never touch data themselves. */
export type EventService = {
  createEvent(
    familyId: string,
    memberId: string,
    input: CreateEventInput,
  ): Promise<{ ok: true; event: unknown } | ({ ok: false } & Record<string, unknown>)>
  listEvents(familyId: string, memberId: string, input: ListEventsInput): Promise<unknown>
}
