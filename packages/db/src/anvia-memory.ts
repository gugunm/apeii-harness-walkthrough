import { integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

// Mirrors the tables of @anvia/memory-drizzle (DrizzleMemoryStore reads/writes them by name).
// Keep in sync with that package when upgrading.

export const agentMemorySessions = pgTable(
  'agent_memory_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    scopeKey: text('scope_key').notNull(),
    sessionId: text('session_id').notNull(),
    userId: text('user_id'),
    metadata: jsonb('metadata')
      .notNull()
      .default(sql`'{}'::jsonb`),
    compactionState: jsonb('compaction_state'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('agent_memory_sessions_scope_key_key').on(t.scopeKey)],
)

export const agentMemoryMessages = pgTable(
  'agent_memory_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    memorySessionId: uuid('memory_session_id')
      .notNull()
      .references(() => agentMemorySessions.id, { onDelete: 'cascade' }),
    runId: text('run_id').notNull(),
    turn: integer('turn').notNull(),
    position: integer('position').notNull(),
    role: text('role').notNull(),
    message: jsonb('message').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('agent_memory_messages_session_position_key').on(t.memorySessionId, t.position),
  ],
)

export const agentMemoryErrors = pgTable('agent_memory_errors', {
  id: uuid('id').defaultRandom().primaryKey(),
  memorySessionId: uuid('memory_session_id')
    .notNull()
    .references(() => agentMemorySessions.id, { onDelete: 'cascade' }),
  runId: text('run_id').notNull(),
  error: jsonb('error').notNull(),
  messages: jsonb('messages').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const agentMemoryWrites = pgTable(
  'agent_memory_writes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    scopeKey: text('scope_key').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    fingerprint: text('fingerprint').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('agent_memory_writes_scope_key_idempotency_key_key').on(
      t.scopeKey,
      t.idempotencyKey,
    ),
  ],
)
