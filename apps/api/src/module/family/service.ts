import { randomUUID } from 'node:crypto'
import { account, db, families, familyMembers, user } from '@apeii/db'
import { and, eq } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import type { AddMemberInput } from './schema'

export type CreateFamilyResult =
  | { ok: true; family: typeof families.$inferSelect }
  | { ok: false; reason: 'already-in-family' }

export type AddMemberResult =
  | { ok: true; member: MemberView }
  | { ok: false; reason: 'duplicate-name' | 'already-in-family' | 'no-account' }

export type RemoveMemberResult =
  | { ok: true }
  | { ok: false; reason: 'not-found' | 'last-parent' | 'family-owner' }

export type MemberView = {
  id: string
  displayName: string
  role: string
  hasLogin: boolean
  isOwner: boolean
}

export async function createFamily(userId: string, name: string): Promise<CreateFamilyResult> {
  const existing = await db
    .select({ id: familyMembers.id })
    .from(familyMembers)
    .where(eq(familyMembers.userId, userId))
    .limit(1)

  if (existing.length > 0) {
    return { ok: false, reason: 'already-in-family' }
  }

  const [me] = await db.select({ name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  const [family] = await db.insert(families).values({ name, ownerId: userId }).returning()

  await db.insert(familyMembers).values({
    familyId: family.id,
    userId,
    displayName: me.name,
    role: 'parent',
  })

  return { ok: true, family }
}

export async function findFamilyByUserId(userId: string) {
  const rows = await db
    .select({ family: families, role: familyMembers.role })
    .from(familyMembers)
    .innerJoin(families, eq(families.id, familyMembers.familyId))
    .where(eq(familyMembers.userId, userId))
    .limit(1)

  const row = rows[0]

  if (!row) {
    return null
  }

  return { ...row.family, role: row.role }
}

export async function findMembershipByUserId(userId: string) {
  const rows = await db
    .select({ id: familyMembers.id, familyId: familyMembers.familyId, role: familyMembers.role })
    .from(familyMembers)
    .where(eq(familyMembers.userId, userId))
    .limit(1)

  return rows[0] ?? null
}

export async function listMembers(familyId: string): Promise<MemberView[]> {
  const [family] = await db
    .select({ ownerId: families.ownerId })
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1)

  if (!family) {
    return []
  }

  const rows = await db.select().from(familyMembers).where(eq(familyMembers.familyId, familyId))

  return rows.map((row) => ({
    id: row.id,
    displayName: row.displayName,
    role: row.role,
    hasLogin: row.userId !== null,
    isOwner: row.userId === family.ownerId,
  }))
}

export async function addMember(familyId: string, input: AddMemberInput): Promise<AddMemberResult> {
  const duplicateName = await db
    .select({ id: familyMembers.id })
    .from(familyMembers)
    .where(
      and(eq(familyMembers.familyId, familyId), eq(familyMembers.displayName, input.displayName)),
    )
    .limit(1)

  if (duplicateName.length > 0) {
    return { ok: false, reason: 'duplicate-name' }
  }

  let memberUserId: string | null = null

  if (input.email) {
    const email = input.email.toLowerCase()
    const [existing] = await db.select().from(user).where(eq(user.email, email)).limit(1)

    if (existing) {
      // Attach the registered user to this family. They keep their own password.
      const membership = await findMembershipByUserId(existing.id)

      if (membership) {
        return { ok: false, reason: 'already-in-family' }
      }

      memberUserId = existing.id
    } else if (input.password) {
      // New account, created by the parent with the initial password.
      memberUserId = randomUUID()

      await db.insert(user).values({ id: memberUserId, name: input.displayName, email })

      await db.insert(account).values({
        id: randomUUID(),
        userId: memberUserId,
        accountId: memberUserId,
        providerId: 'credential',
        password: await hashPassword(input.password),
      })
    } else {
      // Email is not registered and no password was given to create one.
      return { ok: false, reason: 'no-account' }
    }
  }

  const [member] = await db
    .insert(familyMembers)
    .values({
      familyId,
      userId: memberUserId,
      displayName: input.displayName,
      role: input.role,
    })
    .returning()

  const [family] = await db
    .select({ ownerId: families.ownerId })
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1)

  return {
    ok: true,
    member: {
      id: member.id,
      displayName: member.displayName,
      role: member.role,
      hasLogin: member.userId !== null,
      isOwner: family !== undefined && member.userId === family.ownerId,
    },
  }
}

export async function removeMember(
  familyId: string,
  memberId: string,
): Promise<RemoveMemberResult> {
  const [member] = await db
    .select()
    .from(familyMembers)
    .where(and(eq(familyMembers.familyId, familyId), eq(familyMembers.id, memberId)))
    .limit(1)

  if (!member) {
    return { ok: false, reason: 'not-found' }
  }

  const [family] = await db
    .select({ ownerId: families.ownerId })
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1)

  if (member.userId && member.userId === family.ownerId) {
    return { ok: false, reason: 'family-owner' }
  }

  if (member.role === 'parent') {
    const parents = await db
      .select({ id: familyMembers.id })
      .from(familyMembers)
      .where(and(eq(familyMembers.familyId, familyId), eq(familyMembers.role, 'parent')))

    if (parents.length === 1) {
      return { ok: false, reason: 'last-parent' }
    }
  }

  await db.delete(familyMembers).where(eq(familyMembers.id, member.id))

  return { ok: true }
}

export async function familyTimezone(familyId: string): Promise<string> {
  const [family] = await db
    .select({ timezone: families.timezone })
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1)

  return family?.timezone ?? 'Asia/Jakarta'
}

/** A moment as YYYY-MM-DD in the family's timezone. */
export function dayIn(timezone: string, at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(at)
}

/** HH:mm of a moment in the family's timezone. */
export function timeIn(timezone: string, at: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).format(at)
}

/** The instant at which it is `day` `time` (HH:mm) in the given timezone. */
export function zonedInstant(day: string, time: string, timezone: string): Date {
  const guess = Date.parse(`${day}T${time}:00Z`)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(new Date(guess))
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  const local = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'))

  // ponytail: one offset lookup, wrong only across a DST change; WIB has none.
  return new Date(guess - (local - guess))
}
