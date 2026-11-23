import { createMemory, createMemoryStore, createSession, runAgent } from '@apeii/agents'
import type { AgentCaller, Message } from '@apeii/agents'
import { families, familyMembers, db } from '@apeii/db'
import { observability } from '@apeii/observability'
import { eq } from 'drizzle-orm'
import type { BillService } from '@apeii/plugin-bill'
import type { EventService } from '@apeii/plugin-event'
import type { ExpenseService } from '@apeii/plugin-expense'
import type { KnowledgeService } from '@apeii/plugin-knowledge'
import type { ReminderService } from '@apeii/plugin-reminder'
import type { TaskService } from '@apeii/plugin-task'
import * as billService from '../bill/service'
import * as eventService from '../event/service'
import * as expenseService from '../expense/service'
import * as knowledgeService from '../knowledge/service'
import * as reminderService from '../reminder/service'
import * as taskService from '../task/service'

// One agent conversation per family member: the memory scope key is
// [sessionId, userId], so history never crosses members or families.
function chatSession(familyId: string, userId: string) {
  return createSession(`family:${familyId}:user:${userId}`, userId)
}

// What each plugin's tools call; the plugin only declares the contract (see docs/decision/0011).
export const pluginServices = {
  bill: billService satisfies BillService,
  expense: expenseService satisfies ExpenseService,
  event: eventService satisfies EventService,
  task: taskService satisfies TaskService,
  reminder: reminderService satisfies ReminderService,
  knowledge: knowledgeService satisfies KnowledgeService,
}

async function findCaller(
  familyId: string,
  memberId: string,
  userId: string,
): Promise<AgentCaller> {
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
    memberId,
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
    caller: await findCaller(familyId, memberId, userId),
    services: pluginServices,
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
