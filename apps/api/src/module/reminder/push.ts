import { readFileSync } from 'node:fs'
import { db, pushTokens } from '@apeii/db'
import { and, eq, inArray } from 'drizzle-orm'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getMessaging } from 'firebase-admin/messaging'

const DEAD_TOKEN = [
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]

/** FCM client, or null when FIREBASE_SERVICE_ACCOUNT_PATH is not set (reminders are then only logged). */
function messaging() {
  const path = process.env.FIREBASE_SERVICE_ACCOUNT_PATH

  if (!path) return null

  if (getApps().length === 0) {
    initializeApp({ credential: cert(JSON.parse(readFileSync(path, 'utf8'))) })
  }

  return getMessaging()
}

/** Pushes to every device the member registered. Tokens FCM reports as dead are deleted. */
export async function pushToMember(
  familyId: string,
  memberId: string,
  message: { body: string; data: Record<string, string> },
): Promise<number> {
  const fcm = messaging()

  if (!fcm) return 0

  const rows = await db
    .select({ token: pushTokens.token })
    .from(pushTokens)
    .where(and(eq(pushTokens.familyId, familyId), eq(pushTokens.memberId, memberId)))

  if (rows.length === 0) return 0

  const tokens = rows.map((r) => r.token)
  const result = await fcm.sendEachForMulticast({
    tokens,
    notification: { title: 'Kinora', body: message.body },
    data: message.data,
  })
  const dead = tokens.filter((_, i) => DEAD_TOKEN.includes(result.responses[i].error?.code ?? ''))

  if (dead.length > 0) {
    await db.delete(pushTokens).where(inArray(pushTokens.token, dead))
  }

  return result.successCount
}
