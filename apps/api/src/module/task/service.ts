import { db, familyMembers, tasks } from '@apeii/db'
import { and, asc, desc, eq, gte, lte, or } from 'drizzle-orm'
import {
  dayIn,
  dueDateFor,
  familyTimezone,
  findMemberByName,
  monthAfter,
  weekdayOf,
  addDays,
} from '../family/service'
import { cancelTaskReminders, createDayReminder } from '../reminder/service'
import { weekdays } from '@apeii/plugin-task'
import type { CreateTaskInput, ListTasksInput } from '@apeii/plugin-task'

export type TaskView = {
  id: string
  title: string
  assignee: string | null
  dueDate: string | null
  repeat: string
  /** Weekday name for weekly tasks, day of month for monthly ones. */
  repeatOn: string | number | null
  status: string
  visibility: string
}

export type CreateTaskResult =
  | { ok: true; task: TaskView }
  | { ok: false; reason: 'unknown-assignee'; members: string[] }
  | { ok: false; reason: 'ambiguous-assignee'; candidates: string[] }

export type CompleteTaskResult =
  | {
      ok: true
      task: TaskView
      /** The next occurrence of a repeating task. */ next: TaskView | null
    }
  | { ok: false; reason: 'not-found' | 'already-done' }

function visibleTo(memberId: string) {
  return or(eq(tasks.visibility, 'shared'), eq(tasks.createdBy, memberId))
}

function repeatOn(repeat: string, repeatDay: number | null): string | number | null {
  if (repeat === 'weekly' && repeatDay !== null) return weekdays[repeatDay]

  return repeat === 'monthly' ? repeatDay : null
}

/** A task row with the assignee's name, as the API and the agent tools show it. */
async function viewsOf(rows: (typeof tasks.$inferSelect)[], familyId: string): Promise<TaskView[]> {
  const members = await db
    .select({ id: familyMembers.id, name: familyMembers.displayName })
    .from(familyMembers)
    .where(eq(familyMembers.familyId, familyId))
  const names = new Map(members.map((m) => [m.id, m.name]))

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    assignee: row.assigneeId ? (names.get(row.assigneeId) ?? null) : null,
    dueDate: row.dueDate,
    repeat: row.repeat,
    repeatOn: repeatOn(row.repeat, row.repeatDay),
    status: row.status,
    visibility: row.visibility,
  }))
}

/** The first occurrence on or after `today` of a repeating task. */
export function firstOccurrence(
  repeat: string,
  repeatDay: number | null,
  today: string,
): string | null {
  if (repeat === 'daily') return today

  if (repeat === 'weekly' && repeatDay !== null) {
    return addDays(today, (repeatDay - weekdayOf(today) + 7) % 7)
  }

  if (repeat === 'monthly' && repeatDay !== null) {
    const [year, month] = today.split('-').map(Number)
    const thisMonth = dueDateFor(year, month, repeatDay)

    return thisMonth >= today ? thisMonth : monthAfter(year, month, repeatDay)
  }

  return null
}

export async function createTask(
  familyId: string,
  memberId: string,
  input: CreateTaskInput,
  now = new Date(),
  // The document the record was approved from (document intake); the agent's tool never sets it.
  documentId?: string,
): Promise<CreateTaskResult> {
  let assigneeId = memberId

  if (input.assignee) {
    const match = await findMemberByName(familyId, input.assignee)

    if (match.status === 'unknown') {
      return { ok: false, reason: 'unknown-assignee', members: match.members }
    }

    if (match.status === 'ambiguous') {
      return { ok: false, reason: 'ambiguous-assignee', candidates: match.candidates }
    }

    assigneeId = match.id
  }

  const timezone = await familyTimezone(familyId)
  let repeatDay: number | null = null

  if (input.repeat === 'weekly' && input.weekday) repeatDay = weekdays.indexOf(input.weekday)

  if (input.repeat === 'monthly') repeatDay = input.monthDay ?? null

  const dueDate =
    input.dueDate ?? firstOccurrence(input.repeat, repeatDay, dayIn(timezone, now)) ?? null
  const [row] = await db
    .insert(tasks)
    .values({
      familyId,
      title: input.title,
      assigneeId,
      dueDate,
      repeat: input.repeat,
      repeatDay,
      visibility: input.visibility,
      createdBy: memberId,
      documentId,
    })
    .returning()
  const [task] = await viewsOf([row], familyId)

  await remindTask(row, timezone, now)

  return { ok: true, task }
}

/** A task with a due date gets one reminder at 08:00 on that day, to its assignee. */
async function remindTask(row: typeof tasks.$inferSelect, timezone: string, now: Date) {
  if (!row.dueDate) return

  await createDayReminder(
    {
      familyId: row.familyId,
      taskId: row.id,
      text: `${row.title} is due today`,
      day: row.dueDate,
      attendeeId: row.assigneeId ?? row.createdBy,
      createdBy: row.createdBy,
      timezone,
    },
    now,
  )
}

/**
 * The next due date after a completed occurrence: one step on from its due date, and
 * past today, so a task finished late does not come back already overdue.
 */
export function nextOccurrence(
  repeat: string,
  repeatDay: number | null,
  dueDate: string | null,
  today: string,
): string | null {
  if (repeat === 'none') return null

  const step = (day: string) => {
    if (repeat === 'daily') return addDays(day, 1)

    if (repeat === 'weekly') return addDays(day, 7)

    const [year, month] = day.split('-').map(Number)

    return monthAfter(year, month, repeatDay ?? 1)
  }
  let next = step(dueDate ?? today)

  while (next <= today) next = step(next)

  return next
}

/** Tasks the member can see. Open ones: soonest due first, none-due last. Done ones: latest first. */
export async function listTasks(
  familyId: string,
  memberId: string,
  filter: ListTasksInput,
): Promise<TaskView[]> {
  const match = filter.assignee ? await findMemberByName(familyId, filter.assignee) : undefined

  if (match && match.status !== 'found') return []

  const order =
    filter.status === 'open' ? [asc(tasks.dueDate), asc(tasks.createdAt)] : [desc(tasks.doneAt)]
  const rows = await db
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.familyId, familyId),
        eq(tasks.status, filter.status),
        visibleTo(memberId),
        match ? eq(tasks.assigneeId, match.id) : undefined,
        filter.from ? gte(tasks.dueDate, filter.from) : undefined,
        filter.to ? lte(tasks.dueDate, filter.to) : undefined,
      ),
    )
    .orderBy(...order)
    .limit(200)

  return viewsOf(rows, familyId)
}

export async function completeTask(
  familyId: string,
  memberId: string,
  taskId: string,
  now = new Date(),
): Promise<CompleteTaskResult> {
  const [existing] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.familyId, familyId), visibleTo(memberId)))
    .limit(1)

  if (!existing) return { ok: false, reason: 'not-found' }

  // One UPDATE guarded by status, so two taps complete it once.
  const [row] = await db
    .update(tasks)
    .set({ status: 'done', doneAt: now, doneBy: memberId, updatedAt: now })
    .where(and(eq(tasks.id, taskId), eq(tasks.status, 'open')))
    .returning()

  if (!row) return { ok: false, reason: 'already-done' }

  const [task] = await viewsOf([row], familyId)

  await cancelTaskReminders(familyId, row.id, now)

  const timezone = await familyTimezone(familyId)
  const nextDue = nextOccurrence(row.repeat, row.repeatDay, row.dueDate, dayIn(timezone, now))

  if (!nextDue) return { ok: true, task, next: null }

  // ponytail: not one transaction; a crash here completes the task without creating the next one.
  const [created] = await db
    .insert(tasks)
    .values({
      familyId,
      title: row.title,
      assigneeId: row.assigneeId,
      dueDate: nextDue,
      repeat: row.repeat,
      repeatDay: row.repeatDay,
      visibility: row.visibility,
      createdBy: row.createdBy,
    })
    .returning()

  await remindTask(created, timezone, now)

  const [next] = await viewsOf([created], familyId)

  return { ok: true, task, next }
}

export type CompleteByTitleResult =
  | CompleteTaskResult
  | {
      ok: false
      reason: 'ambiguous'
      candidates: { title: string; assignee: string | null; dueDate: string | null }[]
    }

/**
 * Completes the one open task whose title matches (an exact title wins over partial ones).
 * Several matches are returned so the agent can ask which one; none changes nothing.
 */
export async function completeTaskByTitle(
  familyId: string,
  memberId: string,
  title: string,
  assignee?: string,
  now = new Date(),
): Promise<CompleteByTitleResult> {
  const open = await listTasks(familyId, memberId, { status: 'open', assignee })
  const wanted = title.trim().toLowerCase()
  const exact = open.filter((t) => t.title.toLowerCase() === wanted)
  const matches =
    exact.length > 0 ? exact : open.filter((t) => t.title.toLowerCase().includes(wanted))

  if (matches.length === 0) return { ok: false, reason: 'not-found' }

  if (matches.length > 1) {
    return {
      ok: false,
      reason: 'ambiguous',
      candidates: matches.map((t) => ({
        title: t.title,
        assignee: t.assignee,
        dueDate: t.dueDate,
      })),
    }
  }

  return completeTask(familyId, memberId, matches[0].id, now)
}
