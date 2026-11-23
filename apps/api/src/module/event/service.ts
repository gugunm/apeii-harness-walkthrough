import { db, events, familyMembers } from '@apeii/db'
import { and, asc, eq, lt, or, sql } from 'drizzle-orm'
import {
  addDays,
  dayIn,
  familyTimezone,
  findMemberByName,
  timeIn,
  zonedInstant,
} from '../family/service'
import { createDayReminder } from '../reminder/service'
import type { CreateEventInput, ListEventsInput } from '@apeii/plugin-event'

export type EventView = {
  id: string
  title: string
  date: string
  /** HH:mm, null for an all-day event. */
  time: string | null
  endDate: string | null
  endTime: string | null
  allDay: boolean
  location: string | null
  attendee: string | null
  visibility: string
}

export type CreateEventResult =
  | { ok: true; event: EventView }
  | { ok: false; reason: 'end-before-start' }
  | { ok: false; reason: 'unknown-attendee'; members: string[] }
  | { ok: false; reason: 'ambiguous-attendee'; candidates: string[] }

function visibleTo(memberId: string) {
  return or(eq(events.visibility, 'shared'), eq(events.createdBy, memberId))
}

async function familyMemberNames(familyId: string) {
  return db
    .select({ id: familyMembers.id, name: familyMembers.displayName })
    .from(familyMembers)
    .where(eq(familyMembers.familyId, familyId))
}

function toView(
  row: typeof events.$inferSelect,
  attendee: string | null,
  timezone: string,
): EventView {
  return {
    id: row.id,
    title: row.title,
    date: dayIn(timezone, row.startsAt),
    time: row.allDay ? null : timeIn(timezone, row.startsAt),
    endDate: row.endsAt ? dayIn(timezone, row.endsAt) : null,
    endTime: row.endsAt && !row.allDay ? timeIn(timezone, row.endsAt) : null,
    allDay: row.allDay,
    location: row.location,
    attendee,
    visibility: row.visibility,
  }
}

export async function createEvent(
  familyId: string,
  memberId: string,
  input: CreateEventInput,
  // The document the record was approved from (document intake); the agent's tool never sets it.
  documentId?: string,
): Promise<CreateEventResult> {
  const timezone = await familyTimezone(familyId)
  let attendee: { id: string; name: string } | undefined

  if (input.attendee) {
    const match = await findMemberByName(familyId, input.attendee)

    if (match.status === 'unknown') {
      return { ok: false, reason: 'unknown-attendee', members: match.members }
    }

    if (match.status === 'ambiguous') {
      return { ok: false, reason: 'ambiguous-attendee', candidates: match.candidates }
    }

    attendee = match
  }

  const allDay = input.time === undefined
  const startsAt = zonedInstant(input.date, input.time ?? '00:00', timezone)
  let endsAt: Date | null = null

  if (allDay && input.endDate) {
    endsAt = zonedInstant(input.endDate, '00:00', timezone)
  } else if (input.endTime) {
    endsAt = zonedInstant(input.endDate ?? input.date, input.endTime, timezone)
  }

  if (endsAt && endsAt < startsAt) {
    return { ok: false, reason: 'end-before-start' }
  }

  const [row] = await db
    .insert(events)
    .values({
      familyId,
      title: input.title,
      startsAt,
      endsAt,
      allDay,
      location: input.location,
      assigneeId: attendee?.id,
      visibility: input.visibility,
      createdBy: memberId,
      documentId,
    })
    .returning()

  const view = toView(row, attendee?.name ?? null, timezone)

  await createDayReminder({
    familyId,
    eventId: row.id,
    text: view.time ? `${row.title} today at ${view.time}` : `${row.title} today (all day)`,
    day: view.date,
    attendeeId: attendee?.id ?? memberId,
    createdBy: memberId,
    timezone,
  })

  return { ok: true, event: view }
}

/**
 * Events the member can see, soonest first. Without `from` it lists from today on;
 * an event stays listed until its last day has started. `to` is inclusive.
 */
export async function listEvents(
  familyId: string,
  memberId: string,
  filter: ListEventsInput,
  now = new Date(),
): Promise<EventView[]> {
  const timezone = await familyTimezone(familyId)
  const members = await familyMemberNames(familyId)
  const match = filter.attendee ? await findMemberByName(familyId, filter.attendee) : undefined

  if (match && match.status !== 'found') {
    return []
  }

  const attendee = match

  const rangeStart = zonedInstant(filter.from ?? dayIn(timezone, now), '00:00', timezone)
  const rangeEnd = filter.to ? zonedInstant(addDays(filter.to, 1), '00:00', timezone) : undefined
  const rows = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.familyId, familyId),
        visibleTo(memberId),
        sql`coalesce(${events.endsAt}, ${events.startsAt}) >= ${rangeStart.toISOString()}::timestamptz`,
        rangeEnd ? lt(events.startsAt, rangeEnd) : undefined,
        attendee ? eq(events.assigneeId, attendee.id) : undefined,
      ),
    )
    .orderBy(asc(events.startsAt))
    .limit(100)

  const names = new Map(members.map((m) => [m.id, m.name]))

  return rows.map((row) =>
    toView(row, row.assigneeId ? (names.get(row.assigneeId) ?? null) : null, timezone),
  )
}

export type DeleteEventResult = { ok: true } | { ok: false; reason: 'not-found' | 'forbidden' }

/**
 * Deletes an event and its reminders (cascade). Only its creator or a parent may, and a
 * private event is invisible to everyone else, so it reads as not found.
 */
export async function deleteEvent(
  familyId: string,
  memberId: string,
  role: string,
  eventId: string,
): Promise<DeleteEventResult> {
  const [event] = await db
    .select({ createdBy: events.createdBy })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.familyId, familyId), visibleTo(memberId)))
    .limit(1)

  if (!event) {
    return { ok: false, reason: 'not-found' }
  }

  if (event.createdBy !== memberId && role !== 'parent') {
    return { ok: false, reason: 'forbidden' }
  }

  await db.delete(events).where(and(eq(events.id, eventId), eq(events.familyId, familyId)))

  return { ok: true }
}
