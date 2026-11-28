# Kinora MVP — Build plan

Source: [PRD.md](PRD.md), [user-stories.md](user-stories.md), [data-model.md](data-model.md), [screens.md](screens.md).

Milestones run in order. Tickets inside a milestone run in order. Every ticket ends in something you can run; **Done when** is the check. Each ticket also needs `pnpm lint` and `pnpm format` to pass, and docs updated if it changes a rule.

**Status** is one of: `Todo` (nothing built), `UI only` (the screen exists with sample data, the check has not passed), `In progress` (built, check not run or partly run), `Done` (the "Done when" check ran and passed), `Skipped` (left out on the owner's request; the check did not run). Change a status only after running the check, and show its output.

Milestones marked _(added)_ were not in the original list but are needed for the PRD success criteria.

## M1 Project setup, auth and a family record

| #   | Ticket                                                                                               | Done when                                                                                                                                                                                             | Status |
| --- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1.1 | Tables `families`, `family_members` in `@apeii/db`                                                   | `pnpm db:up` then `pnpm --filter @apeii/db db:migrate` creates both tables                                                                                                                            | Done   |
| 1.2 | API: better-auth bearer plugin + CORS for the app origins                                            | `curl` sign-up and sign-in return a token; a call without it returns 401                                                                                                                              | Done   |
| 1.3 | API `module/family`: create family, get my family (creator becomes parent)                           | `curl` creates a family and reads it back with the token                                                                                                                                              | Done   |
| 1.4 | API: add, list, remove members (parent only)                                                         | `curl` as parent adds a member; as a member gets 403                                                                                                                                                  | Done   |
| 1.5 | Family guard: one helper that gets `family_id` from the signed-in user; used by every route          | A script with two families shows A cannot read B's family or members (404)                                                                                                                            | Done   |
| 1.6 | Scaffold `apps/mobile` (Vite, Ionic React, React Router, Capacitor) and write `docs/rules/mobile.md` | `pnpm --filter mobile dev` shows the 4 empty tabs; `npx cap run android` opens it on the emulator                                                                                                     | Done   |
| 1.7 | Screens A1 Sign in, A2 Sign up, A3 Create family, T4 Family with M2 Add member                       | On the phone: sign up → create family → add a member → it is listed                                                                                                                                   | Done   |
| 1.8 | Join or invite an existing registered user by email (parent only) _(added)_                          | `curl` as parent adds an existing user's email to the family (no new account, no password set); that user signs in and sees the family; an email whose user already has a family is rejected with 409 | Done   |
| 1.9 | Family owner protection: `families.owner_id`, owner cannot be removed _(added)_                      | Migration adds `owner_id` set at creation; `curl` with two parents shows removing the owner is rejected with 409 while the other parent can be removed                                                | Done   |

## M2 Chat with the agent _(added)_

Bills, expenses and events are added in chat, so the agent comes first.

| #   | Ticket                                                                                     | Done when                                                                    | Status |
| --- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ------ |
| 2.1 | API `module/chat`: send a message, run the Kinora agent (`@apeii/agents`), return reply    | `curl` a message and get a reply                                             | Done   |
| 2.2 | Agent knows the caller: `family_id` and member passed to every tool; WIB "today" in prompt | Asking "what's today's date?" answers in WIB                                 | Done   |
| 2.3 | Chat history saved per member                                                              | Two messages, then `GET` history returns both in order                       | Done   |
| 2.4 | Lens tracing on every chat run                                                             | A chat run shows its generation and tool spans in Lens                       | Done   |
| 2.5 | Screen T1 Chat (send, typing state, retry on error)                                        | On the phone: send "hi", get a reply; airplane mode shows "Not sent · Retry" | Done   |

## M3 Bills: create, list, mark as paid

| #   | Ticket                                                                           | Done when                                                                                         | Status |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------ |
| 3.1 | Tables `categories`, `bills`, `bill_payments`                                    | Migration creates them                                                                            | Done   |
| 3.2 | API `module/bill`: create, list (paid/unpaid for current period), pay            | `curl` creates a monthly bill due on the 31st; list shows next due 30 Nov; pay marks Nov as paid  | Done   |
| 3.3 | Agent tools `add_bill`, `list_bills`, `pay_bill` calling the same service        | In chat: "internet bill Rp350.000 due the 31st monthly" → "which bills are unpaid?" → "I paid it" | Done   |
| 3.4 | Screen T2 Agenda with the **Bills** segment, D1 Item detail, swipe **Mark paid** | On the phone: the bill from chat is listed; Mark paid shows **Paid**                              | Done   |

## M4 Bill reminders

| #   | Ticket                                                                                                      | Done when                                                                                | Status |
| --- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------ |
| 4.1 | Table `reminders`; creating a bill creates its next period's reminders (3 days before + due day, 08:00 WIB) | A bill due 1 Dec has reminder rows for 28 Nov and 1 Dec at 08:00 WIB                     | Done   |
| 4.2 | Scheduler in the API: every minute, send due rows and set `sent_at` (logs only, no push yet)                | A reminder set 1 minute ahead is logged once; restarting the API does not log it again   | Done   |
| 4.3 | Paying a period cancels its unsent reminders and creates the next period's                                  | After pay, the 1 Dec reminder has `canceled_at`; next month's rows exist                 | Done   |
| 4.4 | Table `push_tokens`; app asks permission and registers the FCM token; sign-out removes it                   | Token row appears after sign-in on Android and disappears after sign-out                 | Done   |
| 4.5 | Scheduler sends through FCM; members without login → parents                                                | A reminder 1 minute ahead arrives on the Android phone; tapping it opens D1 for the bill | Done   |

## M5 Expense log

| #   | Ticket                                                                  | Done when                                                                                            | Status |
| --- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------ |
| 5.1 | Table `expenses`                                                        | Migration creates it                                                                                 | Done   |
| 5.2 | API `module/expense`: create and list (date range, category)            | `curl` adds Rp85.000 groceries today and lists it                                                    | Done   |
| 5.3 | Agent tools `add_expense`, `list_expenses`; unknown category is created | In chat: "I spent Rp85.000 at Indomaret for groceries" → "what did we spend on groceries this week?" | Done   |
| 5.4 | Private expenses hidden from other members                              | Member A adds a private expense; member B's list does not show it                                    | Done   |

## M6 Calendar

| #   | Ticket                                                               | Done when                                                             | Status |
| --- | -------------------------------------------------------------------- | --------------------------------------------------------------------- | ------ |
| 6.1 | Table `events`; API `module/event`: create and list upcoming         | `curl` adds "School trip, 5 Dec, all day" and lists it                | Done   |
| 6.2 | Agent tools `add_event`, `list_events`; end before start is rejected | In chat: "school trip for Dika on 5 Dec" → "what's coming this week?" | Done   |
| 6.3 | Event reminder at 08:00 WIB on its day                               | An event for today at a test time sends a push                        | Done   |
| 6.4 | **Events** segment in T2 Agenda                                      | On the phone: the event from chat is listed under Events              | Done   |

## M7 Tasks and plain reminders _(added)_

| #   | Ticket                                                                                                | Done when                                                                                                                                                                   | Status |
| --- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 7.1 | Table `tasks`; API `module/task`: create, list, complete                                              | `curl` adds, lists and completes a task                                                                                                                                     | Done   |
| 7.2 | Agent tools `add_task`, `list_tasks`, `complete_task`; clarifying question when ambiguous             | "remind Dika to take out the trash every Monday" creates a weekly task; "remind Budi…" (unknown) asks who                                                                   | Done   |
| 7.3 | Recurring tasks: completing one creates the next; due-date reminder                                   | Complete Monday's task → next Monday's task exists with a reminder                                                                                                          | Done   |
| 7.4 | Agent tools `add_reminder`, `list_reminders`                                                          | "remind me to call the dentist tomorrow at 10" → push arrives at 10:00                                                                                                      | Done   |
| 7.5 | **Tasks** segment in T2 Agenda, tap to complete with undo                                             | On the phone: tick a task, it moves to Done                                                                                                                                 | Done   |
| 7.6 | `DELETE /api/events/:id` (creator or parent) and a **Delete event** button in D1 _(added)_            | `curl` as a member deleting a parent's event gets 403; on the phone: Delete event removes it from T2                                                                        | Done   |
| 7.7 | `GET/DELETE /api/reminders`, **Reminders** segment in T2, and real reminders on the D1 page _(added)_ | `curl` lists reminders and a member canceling a parent's gets 403; on the phone: a reminder shows in the segment, swipe-delete removes it, an event page lists its reminder | Done   |

## M8 Family knowledge (RAG) _(added)_

| #   | Ticket                                                                             | Done when                                                                      | Status |
| --- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------ |
| 8.1 | Qdrant in Docker Compose; local embedding model; table `documents`                 | `docker compose up` starts Qdrant; a test script embeds and finds a sentence   | Done   |
| 8.2 | "Remember that…" saves a note (document `note`) and its chunk in Qdrant            | "remember the Wi-Fi password is hello123" → a point with my `family_id`        | Done   |
| 8.3 | Agent tool `search_knowledge`: filter by family and visibility, top 5, cite source | "what's the Wi-Fi password?" answers hello123 and cites the note               | Done   |
| 8.4 | "I don't know" rule                                                                | 3 of 3 out-of-scope questions get `I don't know`; family B never gets A's note | Done   |

## M9 Document Intake _(added)_

| #   | Ticket                                                                                                     | Done when                                                                                  | Status |
| --- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------ |
| 9.1 | Upload in chat (📎 camera / gallery photo, max 10 MB); file saved to `UPLOAD_DIR` (a Docker volume in M12) | On the phone: a photo appears in chat and a `documents` row with status `processing`       | Done   |
| 9.2 | Workflow steps 1–4: read, classify, chunk + embed, extract (JSON schema), each a Lens span                 | A sample letter becomes searchable and has a `proposal` with items                         | Done   |
| 9.3 | Expense items saved right away; no other items → `saved`                                                   | A sample receipt creates an expense with no approval                                       | Done   |
| 9.4 | Approval gate (proposal kept in Postgres, see decision 0013) and M1 Review proposal screen                 | Parent approves a letter → task, event and reminders created; approving twice adds nothing | Done   |
| 9.5 | Screens T3 Documents and D2 Document detail, delete document                                               | Deleting a document removes its Qdrant points; chat no longer cites it                     | Done   |
| 9.6 | Demo check on 5 sample documents                                                                           | At least 4 of 5 produce the right proposal                                                 | Done   |

## M10 MCP producer _(added)_

| #    | Ticket                                                                              | Done when                                                   | Status |
| ---- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------ |
| 10.1 | Table `mcp_tokens`; M3 MCP token screen (create once, revoke)                       | A parent creates a token; only its hash is stored           | Done   |
| 10.2 | MCP server (decision 0014) with `list_tasks`, `search_family_knowledge` (read only) | Claude Desktop connects with the token and calls both tools | Done   |
| 10.3 | `add_task` over MCP (cut first if time runs short)                                  | Claude Desktop adds a task; it shows in T2                  | Done   |

## M11 Evals _(added)_

| #    | Ticket                                                                            | Done when                                                  | Status |
| ---- | --------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------ |
| 11.1 | Anonymized sample documents and hand labels in the repo                           | Samples folder with 10 documents and their expected fields | Done   |
| 11.2 | `pnpm eval` runs 35 cases (10 extraction, 15 tool routing, 10 RAG; decision 0015) | One command prints scores and sends them to Lens           | Done   |
| 11.3 | Reach targets                                                                     | Extraction ≥ 80%, tool routing ≥ 85%, RAG ≥ 75%            | Done   |

## M12 Ship _(added)_

| #    | Ticket                                                                                        | Done when                                       | Status  |
| ---- | --------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------- |
| 12.1 | API in Docker Compose (API, Postgres, Qdrant, Lens); MIT license; README with app build steps | A clean clone runs by following only the README | Done    |
| 12.2 | Two-family leak test over API, chat and MCP                                                   | 0 leaks                                         | Done    |
| 12.3 | Android test build on a real phone; iOS in the simulator                                      | Both run the full demo                          | Skipped |
| 12.4 | One real test family uses it                                                                  | ≥ 10 tasks or reminders and ≥ 3 documents       | Skipped |

## If time runs short

Cut in this order (PRD 07): M10.3 MCP write tool, then `@anvia/durable` in 9.4 (keep the proposal in `documents.proposal` and approve with a plain API call).
