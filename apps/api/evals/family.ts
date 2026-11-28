import { randomUUID } from 'node:crypto'
import type { AgentCaller } from '@apeii/agents'
import { db, documents, families, familyMembers, user } from '@apeii/db'
import { eq } from 'drizzle-orm'
import { deleteFile } from '../src/module/document/storage'
import { addMember, createFamily } from '../src/module/family/service'
import { deletePoints } from '../src/module/knowledge/qdrant'

export type EvalFamily = AgentCaller & { memberIds: Record<string, string> }

/**
 * A throwaway family for one suite: parent Rina (the caller) and Dika (member, no login).
 * Every eval run makes its own, so no real family data is read or changed.
 */
export async function createEvalFamily(label: string): Promise<EvalFamily> {
  const userId = randomUUID()

  await db.insert(user).values({
    id: userId,
    name: 'Rina',
    email: `eval-${label}-${Date.now()}@example.com`,
  })

  const created = await createFamily(userId, `Eval ${label}`)

  if (!created.ok) throw new Error(`Could not create the eval family: ${created.reason}`)

  const dika = await addMember(created.family.id, { displayName: 'Dika', role: 'member' })

  if (!dika.ok) throw new Error(`Could not add Dika: ${dika.reason}`)

  const [rina] = await db.select().from(familyMembers).where(eq(familyMembers.userId, userId))

  return {
    familyId: created.family.id,
    memberId: rina.id,
    userId,
    displayName: 'Rina',
    role: 'parent',
    familyName: `Eval ${label}`,
    memberIds: { Rina: rina.id, Dika: dika.member.id },
  }
}

/** Removes everything the suite created: vectors, uploads, rows (cascade) and the user. */
export async function removeEvalFamily(family: EvalFamily): Promise<void> {
  await deletePoints({ must: [{ key: 'family_id', match: { value: family.familyId } }] })
  const uploads = await db
    .select({ filePath: documents.filePath })
    .from(documents)
    .where(eq(documents.familyId, family.familyId))

  for (const { filePath } of uploads) if (filePath) await deleteFile(filePath)
  await db.delete(families).where(eq(families.id, family.familyId))
  await db.delete(user).where(eq(user.id, family.userId))
}
