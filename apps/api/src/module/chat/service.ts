import { createMemory, createMemoryStore, createSession, runAgent } from '@apeii/agents'
import type { AgentCaller, Message } from '@apeii/agents'
import { families, familyMembers, db } from '@apeii/db'
import { observability } from '@apeii/observability'
import { eq } from 'drizzle-orm'
import { billTools } from '../bill/tools'
import { eventTools } from '../event/tools'
import { expenseTools } from '../expense/tools'
import { reminderTools } from '../reminder/tools'
import { taskTools } from '../task/tools'

// One agent conversation per family member: the memory scope key is
// [sessionId, userId], so history never crosses members or families.
function chatSession(familyId: string, userId: string) {
  return createSession(`family:${familyId}:user:${userId}`, userId)
}

async function findCaller(familyId: string, userId: string): Promise<AgentCaller> {
  const [row] = await db
    .select({
      displayName: familyMembers.displayName,
      role: familyMembers.role,
      familyName: families.name,
    })
    .from(familyMembers)
    .innerJoin(families, eq(families.id, familyMembers.familyId))
    .where(eq(familyMembers.userId, userId))
    .limit(1)

  // requireFamily already rejected members of other families, so the row exists.
  return {
    familyId,
    userId,
    displayName: row?.displayName ?? 'member',
    role: row?.role ?? 'member',
    familyName: row?.familyName ?? 'family',
  }
}

export async function sendMessage(
  familyId: string,
  memberId: string,
  userId: string,
  message: string,
) {
  const stream = await runAgent({
    prompt: message,
    caller: await findCaller(familyId, userId),
    callerTools: [
      ...billTools(familyId, memberId),
      ...expenseTools(familyId, memberId),
      ...eventTools(familyId, memberId),
      ...taskTools(familyId, memberId),
      ...reminderTools(familyId, memberId),
    ],
    memory: createMemory(),
    session: chatSession(familyId, userId),
    observability,
  })

  return { reply: await stream.text }
}

export type ChatMessageView = {
  from: 'user' | 'agent'
  text: string
}

/** Chat bubbles from the agent memory store: user and assistant text, in order. */
export async function getHistory(familyId: string, userId: string): Promise<ChatMessageView[]> {
  const messages = await createMemoryStore().load({ scope: chatSession(familyId, userId) })

  return messages.flatMap(toChatMessageView)
}

function toChatMessageView(message: Message): ChatMessageView[] {
  if (message.role !== 'user' && message.role !== 'assistant') return []

  const content =
    typeof message.content === 'string'
      ? message.content
      : message.content.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n')

  const text = content.trim()

  return text ? [{ from: message.role === 'user' ? 'user' : 'agent', text }] : []
}
