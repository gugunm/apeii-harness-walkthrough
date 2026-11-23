import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  check,
  date,
  index,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'

// Shape is dictated by better-auth's drizzle adapter; regenerate rather than hand-edit.
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}

export const families = pgTable('families', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  timezone: text('timezone').notNull().default('Asia/Jakarta'),
  // The creator of the family. Cannot be removed from their own family.
  ownerId: text('owner_id')
    .notNull()
    .references(() => user.id),
  ...timestamps,
})

export const familyMembers = pgTable(
  'family_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .unique()
      .references(() => user.id, { onDelete: 'cascade' }),
    displayName: text('display_name').notNull(),
    role: text('role').notNull(),
    ...timestamps,
  },
  (table) => [
    unique('family_members_family_id_display_name_unique').on(table.familyId, table.displayName),
    check('family_members_role_check', sql`${table.role} in ('parent', 'member')`),
  ],
)

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    ...timestamps,
  },
  (table) => [unique('categories_family_id_name_unique').on(table.familyId, table.name)],
)

// `document_id` links the record to the document it was approved from (M9.4).
export const bills = pgTable(
  'bills',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    repeat: text('repeat').notNull(),
    dueDay: smallint('due_day'),
    dueDate: date('due_date', { mode: 'string' }),
    assigneeId: uuid('assignee_id').references(() => familyMembers.id, { onDelete: 'set null' }),
    documentId: uuid('document_id').references(() => documents.id, { onDelete: 'set null' }),
    visibility: text('visibility').notNull().default('shared'),
    active: boolean('active').notNull().default(true),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => familyMembers.id),
    ...timestamps,
  },
  (table) => [
    check('bills_amount_check', sql`${table.amount} > 0`),
    check('bills_repeat_check', sql`${table.repeat} in ('once', 'monthly')`),
    check('bills_visibility_check', sql`${table.visibility} in ('shared', 'private')`),
    check(
      'bills_due_check',
      sql`(${table.repeat} = 'monthly' and ${table.dueDay} between 1 and 31) or (${table.repeat} = 'once' and ${table.dueDate} is not null)`,
    ),
  ],
)

export const billPayments = pgTable(
  'bill_payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    billId: uuid('bill_id')
      .notNull()
      .references(() => bills.id, { onDelete: 'cascade' }),
    // Due date of the paid period (for `once`, the bill's due_date).
    period: date('period', { mode: 'string' }).notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }).notNull(),
    paidBy: uuid('paid_by')
      .notNull()
      .references(() => familyMembers.id),
    ...timestamps,
  },
  (table) => [
    unique('bill_payments_bill_id_period_unique').on(table.billId, table.period),
    check('bill_payments_amount_check', sql`${table.amount} > 0`),
  ],
)

export const reminders = pgTable(
  'reminders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    fireAt: timestamp('fire_at', { withTimezone: true }).notNull(),
    recipientId: uuid('recipient_id')
      .notNull()
      .references(() => familyMembers.id),
    billId: uuid('bill_id').references(() => bills.id, { onDelete: 'cascade' }),
    eventId: uuid('event_id').references(() => events.id, { onDelete: 'cascade' }),
    taskId: uuid('task_id').references(() => tasks.id, { onDelete: 'cascade' }),
    // Set when sent, so a restart never sends it twice.
    sentAt: timestamp('sent_at', { withTimezone: true }),
    // Set when the bill is paid.
    canceledAt: timestamp('canceled_at', { withTimezone: true }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => familyMembers.id),
    ...timestamps,
  },
  (table) => [
    index('reminders_fire_at_idx').on(table.fireAt),
    check(
      'reminders_one_source_check',
      sql`num_nonnulls(${table.billId}, ${table.eventId}, ${table.taskId}) <= 1`,
    ),
  ],
)

export const pushTokens = pgTable(
  'push_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => familyMembers.id, { onDelete: 'cascade' }),
    // FCM device token.
    token: text('token').notNull().unique(),
    platform: text('platform').notNull(),
    ...timestamps,
  },
  (table) => [check('push_tokens_platform_check', sql`${table.platform} in ('android', 'ios')`)],
)

// Per-family MCP access token (M10). Only the SHA-256 hash is stored.
export const mcpTokens = pgTable('mcp_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  familyId: uuid('family_id')
    .notNull()
    .references(() => families.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => familyMembers.id, { onDelete: 'cascade' }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  ...timestamps,
})

// `document_id` is the receipt an expense was read from (M9.3); tasks, bills and events get theirs with M9.4.
export const expenses = pgTable(
  'expenses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    spentOn: date('spent_on', { mode: 'string' }).notNull(),
    note: text('note'),
    spentBy: uuid('spent_by')
      .notNull()
      .references(() => familyMembers.id),
    documentId: uuid('document_id').references(() => documents.id, { onDelete: 'set null' }),
    visibility: text('visibility').notNull().default('shared'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => familyMembers.id),
    ...timestamps,
  },
  (table) => [
    check('expenses_amount_check', sql`${table.amount} > 0`),
    check('expenses_visibility_check', sql`${table.visibility} in ('shared', 'private')`),
  ],
)

// `document_id` links the record to the document it was approved from (M9.4).
export const events = pgTable(
  'events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    // For an all-day event: midnight of its last day, null for a single day.
    endsAt: timestamp('ends_at', { withTimezone: true }),
    allDay: boolean('all_day').notNull().default(false),
    location: text('location'),
    assigneeId: uuid('assignee_id').references(() => familyMembers.id, { onDelete: 'set null' }),
    documentId: uuid('document_id').references(() => documents.id, { onDelete: 'set null' }),
    visibility: text('visibility').notNull().default('shared'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => familyMembers.id),
    ...timestamps,
  },
  (table) => [
    check('events_visibility_check', sql`${table.visibility} in ('shared', 'private')`),
    check(
      'events_ends_check',
      sql`${table.endsAt} is null or ${table.endsAt} >= ${table.startsAt}`,
    ),
    index('events_starts_at_idx').on(table.startsAt),
  ],
)

// `document_id` links the record to the document it was approved from (M9.4).
export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    assigneeId: uuid('assignee_id').references(() => familyMembers.id, { onDelete: 'set null' }),
    dueDate: date('due_date', { mode: 'string' }),
    repeat: text('repeat').notNull().default('none'),
    // Weekday 0 (Sunday) to 6 for weekly, day 1-31 for monthly, null otherwise.
    repeatDay: smallint('repeat_day'),
    status: text('status').notNull().default('open'),
    doneAt: timestamp('done_at', { withTimezone: true }),
    doneBy: uuid('done_by').references(() => familyMembers.id),
    documentId: uuid('document_id').references(() => documents.id, { onDelete: 'set null' }),
    visibility: text('visibility').notNull().default('shared'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => familyMembers.id),
    ...timestamps,
  },
  (table) => [
    check('tasks_repeat_check', sql`${table.repeat} in ('none', 'daily', 'weekly', 'monthly')`),
    check('tasks_status_check', sql`${table.status} in ('open', 'done')`),
    check('tasks_visibility_check', sql`${table.visibility} in ('shared', 'private')`),
    check(
      'tasks_repeat_day_check',
      sql`(${table.repeat} = 'weekly' and ${table.repeatDay} between 0 and 6)
        or (${table.repeat} = 'monthly' and ${table.repeatDay} between 1 and 31)
        or (${table.repeat} in ('none', 'daily') and ${table.repeatDay} is null)`,
    ),
    index('tasks_family_status_idx').on(table.familyId, table.status),
  ],
)

// An uploaded file or a "remember that..." note; the source of the chunks in Qdrant.
export const documents = pgTable(
  'documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    docType: text('doc_type').notNull(),
    // File name or the first words of a note; used as the citation.
    title: text('title').notNull(),
    // Null for a note.
    filePath: text('file_path'),
    mimeType: text('mime_type'),
    // The note itself, or the text read from a file.
    text: text('text'),
    docDate: date('doc_date', { mode: 'string' }),
    status: text('status').notNull().default('processing'),
    failedStep: text('failed_step'),
    // Extracted action items waiting for a parent to approve (M9).
    proposal: jsonb('proposal'),
    visibility: text('visibility').notNull().default('shared'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => familyMembers.id),
    ...timestamps,
  },
  (table) => [
    check('documents_doc_type_check', sql`${table.docType} in ('school', 'bill', 'other', 'note')`),
    check(
      'documents_status_check',
      sql`${table.status} in ('processing', 'saved', 'needs_approval', 'failed')`,
    ),
    check('documents_visibility_check', sql`${table.visibility} in ('shared', 'private')`),
    index('documents_family_idx').on(table.familyId),
  ],
)

export * from './anvia-memory'
