# Kinora MVP — Data model

Source: [PRD.md](PRD.md), [user-stories.md](user-stories.md). Postgres is the main database (Drizzle, `@apeii/db`). Qdrant holds the RAG vectors. Postgres is the source of truth; Qdrant is an index that can be rebuilt from it.

## Common rules

- **IDs:** `uuid` primary key, default `gen_random_uuid()`. Exception: `user.id` is `text` (owned by better-auth).
- **`family_id`:** every record has `family_id uuid not null` → `families.id`, `on delete cascade`. Exceptions: `user` (auth account, linked to a family through `family_members`) and `families` (it is the family).
- **Timestamps:** `created_at` and `updated_at`, `timestamptz not null default now()`.
- **Money:** `bigint`, whole Rupiah. No decimals, no currency column.
- **Dates:** `date` for calendar days, `timestamptz` for moments. Shown in the family's timezone.
- **Enums:** stored as `text` with a `check` constraint. Simpler to change than Postgres enums.
- **Who did it:** `created_by` points to `family_members.id`, not `user.id`, so members without login fit the same model.
- **Every query filters by `family_id`.** It comes from the signed-in user's `family_members` row, never from the request body.

## Visibility

Tables with personal data have `visibility text not null default 'shared'`, one of:

- `shared`: every member of the family can see it.
- `private`: only `created_by` can see it.

Used by: `bills`, `expenses`, `events`, `tasks`, `documents`. Not used by `families`, `family_members`, `categories`, `bill_payments` (follows its bill), `reminders` (follows its source, or `shared` when it has none), `push_tokens`, `mcp_tokens`.

Rules:

- A list query returns `visibility = 'shared' OR created_by = <me>`.
- The agent, the API, MCP tools and RAG search all apply the same rule.
- Only `created_by` can change a record's visibility.

## Tables

### `user` (exists, better-auth)

Auth account. Shape is set by better-auth; regenerate, do not hand-edit (`packages/db/src/schema.ts`). Also `session`, `account`, `verification`.

| Field      | Type        | Notes            |
| ---------- | ----------- | ---------------- |
| id         | text        | PK               |
| name       | text        | not null         |
| email      | text        | not null, unique |
| created_at | timestamptz |                  |
| updated_at | timestamptz |                  |

### `families`

| Field      | Type        | Notes                              |
| ---------- | ----------- | ---------------------------------- |
| id         | uuid        | PK                                 |
| name       | text        | not null, 1–60 characters          |
| timezone   | text        | not null, default `'Asia/Jakarta'` |
| owner_id   | text        | FK → `user`, the creator           |
| created_at | timestamptz |                                    |
| updated_at | timestamptz |                                    |

- The owner cannot be removed from their own family. `owner_id` has no cascade: the owner's account cannot be deleted while the family exists.

### `family_members`

A person in a family. A member without login (a young kid) has `user_id = null`.

| Field        | Type        | Notes                                                |
| ------------ | ----------- | ---------------------------------------------------- |
| id           | uuid        | PK                                                   |
| family_id    | uuid        | FK → `families`                                      |
| user_id      | text        | FK → `user`, null for a member without login, unique |
| display_name | text        | not null                                             |
| role         | text        | `parent` or `member`                                 |
| created_at   | timestamptz |                                                      |
| updated_at   | timestamptz |                                                      |

- `unique (family_id, display_name)`.
- `unique (user_id)`: one family per user in the MVP.
- A family always has at least one `parent`.

### `categories`

Labels for bills and expenses (for example "Electricity", "School", "Groceries"). Always shared.

| Field      | Type        | Notes           |
| ---------- | ----------- | --------------- |
| id         | uuid        | PK              |
| family_id  | uuid        | FK → `families` |
| name       | text        | not null        |
| created_at | timestamptz |                 |
| updated_at | timestamptz |                 |

- `unique (family_id, name)`.
- Deleting a category sets `category_id = null` on its bills and expenses.

### `bills`

A bill that is due once or every month (S-21).

| Field       | Type        | Notes                                                    |
| ----------- | ----------- | -------------------------------------------------------- |
| id          | uuid        | PK                                                       |
| family_id   | uuid        | FK → `families`                                          |
| category_id | uuid        | FK → `categories`, nullable                              |
| name        | text        | not null                                                 |
| amount      | bigint      | Rp, `> 0`                                                |
| repeat      | text        | `once` or `monthly`                                      |
| due_day     | smallint    | 1–31, required when `repeat = 'monthly'`                 |
| due_date    | date        | required when `repeat = 'once'`                          |
| assignee_id | uuid        | FK → `family_members`, nullable (who pays)               |
| document_id | uuid        | FK → `documents`, nullable, `on delete set null`         |
| visibility  | text        | `shared` or `private`                                    |
| active      | boolean     | not null, default `true`; `false` stops future reminders |
| created_by  | uuid        | FK → `family_members`                                    |
| created_at  | timestamptz |                                                          |
| updated_at  | timestamptz |                                                          |

- Monthly due date = `due_day`, or the last day of the month if the month is shorter.
- A monthly bill's first period is its first due date on or after the day it is created, so a new bill is never born overdue.

### `bill_payments`

One row per paid period of a bill.

| Field      | Type        | Notes                                                    |
| ---------- | ----------- | -------------------------------------------------------- |
| id         | uuid        | PK                                                       |
| family_id  | uuid        | FK → `families`                                          |
| bill_id    | uuid        | FK → `bills`, `on delete cascade`                        |
| period     | date        | due date of the paid period (for `once`, the `due_date`) |
| amount     | bigint      | Rp, `> 0`; may differ from the bill amount               |
| paid_at    | timestamptz | not null                                                 |
| paid_by    | uuid        | FK → `family_members`                                    |
| created_at | timestamptz |                                                          |
| updated_at | timestamptz |                                                          |

- `unique (bill_id, period)`: a period is paid once.
- A period with a payment is "paid"; its remaining reminders are not sent.

### `expenses`

Money spent, for example from a receipt.

| Field       | Type        | Notes                                            |
| ----------- | ----------- | ------------------------------------------------ |
| id          | uuid        | PK                                               |
| family_id   | uuid        | FK → `families`                                  |
| category_id | uuid        | FK → `categories`, nullable                      |
| amount      | bigint      | Rp, `> 0`                                        |
| spent_on    | date        | not null                                         |
| note        | text        | nullable, e.g. shop name                         |
| spent_by    | uuid        | FK → `family_members`                            |
| document_id | uuid        | FK → `documents`, nullable, `on delete set null` |
| visibility  | text        | `shared` or `private`                            |
| created_by  | uuid        | FK → `family_members`                            |
| created_at  | timestamptz |                                                  |
| updated_at  | timestamptz |                                                  |

### `events`

Something on a date, for example a school trip or a doctor's appointment.

| Field       | Type        | Notes                                            |
| ----------- | ----------- | ------------------------------------------------ |
| id          | uuid        | PK                                               |
| family_id   | uuid        | FK → `families`                                  |
| title       | text        | not null                                         |
| starts_at   | timestamptz | not null                                         |
| ends_at     | timestamptz | nullable, `>= starts_at`                         |
| all_day     | boolean     | not null, default `false`                        |
| location    | text        | nullable                                         |
| assignee_id | uuid        | FK → `family_members`, nullable (who goes)       |
| document_id | uuid        | FK → `documents`, nullable, `on delete set null` |
| visibility  | text        | `shared` or `private`                            |
| created_by  | uuid        | FK → `family_members`                            |
| created_at  | timestamptz |                                                  |
| updated_at  | timestamptz |                                                  |

### `tasks`

A chore or to-do (S-10 to S-15). A recurring task keeps one row per occurrence; completing one creates the next.

| Field       | Type        | Notes                                                       |
| ----------- | ----------- | ----------------------------------------------------------- |
| id          | uuid        | PK                                                          |
| family_id   | uuid        | FK → `families`                                             |
| title       | text        | not null                                                    |
| assignee_id | uuid        | FK → `family_members`, nullable                             |
| due_date    | date        | nullable                                                    |
| repeat      | text        | `none`, `daily`, `weekly` or `monthly`, default `none`      |
| repeat_day  | smallint    | weekday 0–6 for `weekly`, day 1–31 for `monthly`, else null |
| status      | text        | `open` or `done`, default `open`                            |
| done_at     | timestamptz | nullable                                                    |
| done_by     | uuid        | FK → `family_members`, nullable                             |
| document_id | uuid        | FK → `documents`, nullable, `on delete set null`            |
| visibility  | text        | `shared` or `private`                                       |
| created_by  | uuid        | FK → `family_members`                                       |
| created_at  | timestamptz |                                                             |
| updated_at  | timestamptz |                                                             |

### `reminders`

One row per push to send. The scheduler (no LLM) sends rows with `fire_at <= now()` and `sent_at is null`.

| Field        | Type        | Notes                                                      |
| ------------ | ----------- | ---------------------------------------------------------- |
| id           | uuid        | PK                                                         |
| family_id    | uuid        | FK → `families`                                            |
| text         | text        | not null, the notification text                            |
| fire_at      | timestamptz | not null, indexed                                          |
| recipient_id | uuid        | FK → `family_members`                                      |
| task_id      | uuid        | FK → `tasks`, nullable, `on delete cascade`                |
| bill_id      | uuid        | FK → `bills`, nullable, `on delete cascade`                |
| event_id     | uuid        | FK → `events`, nullable, `on delete cascade`               |
| sent_at      | timestamptz | nullable; set when sent, so a restart never sends it twice |
| canceled_at  | timestamptz | nullable; set when the task is done or the bill is paid    |
| created_by   | uuid        | FK → `family_members`                                      |
| created_at   | timestamptz |                                                            |
| updated_at   | timestamptz |                                                            |

- At most one of `task_id`, `bill_id`, `event_id` is set. None set = a plain reminder (S-20).
- One row per recipient. A member without login is replaced by one row per parent (see user stories, Conventions).
- Recurring tasks and monthly bills: when a period's reminders are created, only the next period is created ahead. No infinite pre-generation.
- `add_bill` creates a `bills` row plus its reminders (S-21). `pay_bill` sets `canceled_at` on the period's unsent reminders.

### `documents`

An uploaded file or a "remember that…" note. Source of the RAG chunks in Qdrant.

| Field       | Type        | Notes                                                                |
| ----------- | ----------- | -------------------------------------------------------------------- |
| id          | uuid        | PK; used as `source_id` in Qdrant                                    |
| family_id   | uuid        | FK → `families`                                                      |
| doc_type    | text        | `school`, `bill`, `other` or `note`                                  |
| title       | text        | not null; file name or first words of the note; used as the citation |
| file_path   | text        | nullable; storage path of the file, null for a note                  |
| mime_type   | text        | nullable; `image/*` or `application/pdf`                             |
| text        | text        | nullable; text read by vision, or the note itself                    |
| doc_date    | date        | nullable; date found on the document                                 |
| status      | text        | `processing`, `saved`, `needs_approval` or `failed`                  |
| failed_step | text        | nullable; which intake step failed                                   |
| proposal    | jsonb       | nullable; extracted action items waiting for a parent (S-32)         |
| visibility  | text        | `shared` or `private`                                                |
| created_by  | uuid        | FK → `family_members` (the uploader)                                 |
| created_at  | timestamptz |                                                                      |
| updated_at  | timestamptz |                                                                      |

- Files are stored on the server's disk under `UPLOAD_DIR` as `<family_id>/<document_id>.<ext>` (a Docker volume in production), or in a private Cloudflare R2 bucket under the same key when configured ([decision 0016](../decision/0016-r2-upload-storage.md)), not in Postgres. Until the classify step (M9.2) runs, `doc_type` is the placeholder `other`.
- `expense` items are written to `expenses` right away, without approval. Approve turns the other `proposal` items into `tasks`, `bills` or `events` (plus their `reminders`) linked by `document_id`, then clears `proposal` and sets `status = saved`.
- Deleting a document deletes its file and its Qdrant points; linked rows keep existing with `document_id = null`.

### `push_tokens`

| Field      | Type        | Notes                              |
| ---------- | ----------- | ---------------------------------- |
| id         | uuid        | PK                                 |
| family_id  | uuid        | FK → `families`                    |
| member_id  | uuid        | FK → `family_members`              |
| token      | text        | not null, unique; FCM device token |
| platform   | text        | `android` or `ios`                 |
| created_at | timestamptz |                                    |
| updated_at | timestamptz |                                    |

- Removed on sign-out (S-24) and when FCM reports the token invalid.

### `mcp_tokens`

| Field        | Type        | Notes                                  |
| ------------ | ----------- | -------------------------------------- |
| id           | uuid        | PK                                     |
| family_id    | uuid        | FK → `families`                        |
| token_hash   | text        | not null, unique; SHA-256 of the token |
| created_by   | uuid        | FK → `family_members` (a parent)       |
| revoked_at   | timestamptz | nullable                               |
| last_used_at | timestamptz | nullable                               |
| created_at   | timestamptz |                                        |
| updated_at   | timestamptz |                                        |

- The plain token is shown once at creation and never stored.
- One active token per family: creating a new one revokes the old one. A member removed from the family takes the tokens they created with them.
- An MCP call acts as the family with `shared` visibility only. A task added over MCP is `shared` and created by the parent who created the token.

## Relations

```
user 1 ── 0..1 family_members
families * ── 1 user (owner_id: the creator)
families 1 ── * family_members
families 1 ── * categories, bills, bill_payments, expenses, events, tasks, reminders, documents, push_tokens, mcp_tokens
categories 1 ── * bills, expenses          (nullable)
bills 1 ── * bill_payments, reminders
tasks 1 ── * reminders
events 1 ── * reminders
documents 1 ── * tasks, bills, events, expenses   (document_id, nullable)
family_members 1 ── * bills.assignee_id, expenses.spent_by, events.assignee_id, *.created_by, bill_payments.paid_by
```

- A foreign key to another row must point to a row with the same `family_id`. Checked in the service before insert or update.
- Removing a family member sets their `assignee_id` to null; `created_by`, `spent_by` and `paid_by` keep pointing to the removed member (soft history), so members are not hard-deleted while referenced.

## Qdrant (RAG)

One collection, `family_knowledge`. One point per chunk.

| Payload field | Type   | Notes                                      |
| ------------- | ------ | ------------------------------------------ |
| family_id     | uuid   | required, indexed                          |
| visibility    | string | `shared` or `private`, indexed             |
| created_by    | uuid   | family member id, indexed                  |
| doc_type      | string | `school`, `bill`, `other` or `note`        |
| source        | string | file name or note id, used as the citation |
| source_id     | uuid   | `documents.id`, used to delete chunks      |
| date          | string | ISO date of the document                   |
| text          | string | chunk text                                 |

- Vector size 384 and cosine distance, from the local model `multilingual-e5-small` ([decision 0012](../decision/0012-local-embeddings.md)).
- `source` holds the document title (the file name, or the first words of a note), which is the citation.
- Every search has a filter: `family_id = <mine>` and (`visibility = shared` or `created_by = <me>`). Then top 5 by similarity.
- Deleting a source deletes its points by `source_id` filter.
- Postgres keeps the source records; Qdrant can be rebuilt by re-embedding them.
