import { createHash, randomBytes } from 'node:crypto'
import { db, mcpTokens } from '@apeii/db'
import { and, desc, eq, isNull } from 'drizzle-orm'

export type McpTokenStatus = {
  active: boolean
  createdAt: string | null
  lastUsedAt: string | null
}

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

const active = (familyId: string) =>
  and(eq(mcpTokens.familyId, familyId), isNull(mcpTokens.revokedAt))

/** Whether the family has an active token and when it was last used. Never returns the token. */
export async function getTokenStatus(familyId: string): Promise<McpTokenStatus> {
  const [row] = await db
    .select()
    .from(mcpTokens)
    .where(active(familyId))
    .orderBy(desc(mcpTokens.createdAt))
    .limit(1)

  return {
    active: Boolean(row),
    createdAt: row?.createdAt.toISOString() ?? null,
    lastUsedAt: row?.lastUsedAt?.toISOString() ?? null,
  }
}

/** Revokes any active token, then issues a new one. The plain token is returned once and only its hash is stored. */
export async function createToken(familyId: string, memberId: string): Promise<string> {
  const token = `kinora_${randomBytes(32).toString('base64url')}`

  await db.transaction(async (tx) => {
    await tx.update(mcpTokens).set({ revokedAt: new Date() }).where(active(familyId))
    await tx
      .insert(mcpTokens)
      .values({ familyId, tokenHash: hashToken(token), createdBy: memberId })
  })

  return token
}

export async function revokeToken(familyId: string) {
  await db.update(mcpTokens).set({ revokedAt: new Date() }).where(active(familyId))
}

/** The active token matching `token`, with `last_used_at` set to now; null for a missing, wrong or revoked token. */
export async function useToken(
  token: string,
): Promise<{ id: string; familyId: string; createdBy: string } | null> {
  const [row] = await db
    .update(mcpTokens)
    .set({ lastUsedAt: new Date() })
    .where(and(eq(mcpTokens.tokenHash, hashToken(token)), isNull(mcpTokens.revokedAt)))
    .returning({ id: mcpTokens.id, familyId: mcpTokens.familyId, createdBy: mcpTokens.createdBy })

  return row ?? null
}
