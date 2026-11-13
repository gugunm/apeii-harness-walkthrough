import type { AgentMemoryOptions, JsonObject, MemoryScope } from '@anvia/core'
import { DrizzleMemoryStore } from '@anvia/memory-drizzle'
import { db } from '@apeii/db'

export function createMemoryStore() {
  return new DrizzleMemoryStore({ db })
}

export function createMemory(store = createMemoryStore()): AgentMemoryOptions {
  return { store, savePolicy: 'turn' }
}

export function createSession(
  sessionId: string,
  userId?: string,
  metadata?: JsonObject,
): MemoryScope {
  return { sessionId, userId, metadata }
}
