import { db, pushTokens } from '@apeii/db'
import { and, eq } from 'drizzle-orm'

/** Saves a device token for the member. A token seen before moves to the current member. */
export async function registerToken(
  familyId: string,
  memberId: string,
  token: string,
  platform: 'android' | 'ios',
) {
  await db
    .insert(pushTokens)
    .values({ familyId, memberId, token, platform })
    .onConflictDoUpdate({
      target: pushTokens.token,
      set: { familyId, memberId, platform, updatedAt: new Date() },
    })
}

/** Removes the token only when it belongs to the caller. */
export async function removeToken(familyId: string, memberId: string, token: string) {
  await db
    .delete(pushTokens)
    .where(
      and(
        eq(pushTokens.token, token),
        eq(pushTokens.familyId, familyId),
        eq(pushTokens.memberId, memberId),
      ),
    )
}
