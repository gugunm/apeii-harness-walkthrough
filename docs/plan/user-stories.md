# Kinora MVP — User stories

Source: [PRD.md](PRD.md). One story per behavior. A story is done when every acceptance criterion (AC) passes. Each AC is written so an agent or a test can check it.

## Conventions

- **Roles:** _parent_ = family admin who keeps the family organized. _member_ = any family member (kid, partner), parent included. A member _with login_ has an email and password; a member _without login_ (a young kid) is only an assignee.
- **Permissions:**

  | Action                                        | Parent | Member with login |
  | --------------------------------------------- | ------ | ----------------- |
  | Chat, add/list/complete tasks and reminders   | Yes    | Yes               |
  | Add bills, pay bills, add expenses and events | Yes    | Yes               |
  | Add or remove family members                  | Yes    | No                |
  | Upload a document in chat (e.g. a receipt)    | Yes    | Yes               |
  | Approve or reject a proposal (creates tasks)  | Yes    | No                |
  | Delete a document                             | Yes    | No                |
  | Issue or revoke the MCP token                 | Yes    | No                |

- **Build phase** follows the PRD build order: **P1** backend agent, **P2** app chat, **P3** RAG, **P4** workflow, **P5** MCP, **P6** evals. Auth and family setup are part of P1. If time runs short, cut P5 write tools and `@anvia/durable` first.
- **Time and money:** timezone is WIB (`Asia/Jakarta`) for every family. "Today" and relative dates are resolved in WIB at the time the message is received. Dates are stored as ISO dates and shown as `5 Dec 2026`. Currency is Rupiah (`Rp`), whole numbers.
- **Default reminder rule:** a reminder for a due date fires at 08:00 WIB, 3 days before the due date and on the due date itself. Used by S-13, S-21 and S-32.
- **Reminder recipients:** a reminder goes to the assignee. If the assignee has no login, it goes to every parent in the family instead.
- **Language:** the agent replies in the language of the user's message (Indonesian or English). The not-found phrase is exactly `I don't know` in English and `Saya tidak tahu` in Indonesian.
- **Document types (`doc_type`):** `school`, `bill`, `other` (from the classifier) and `note` (from "remember that…" messages).
- **Every query is scoped by `family_id`.** This is an AC of every story that reads or writes family data (see S-60).
- **Assumptions to confirm** (the PRD does not fix these; change them here if wrong): 08:00 WIB reminder time; task visible within 2 seconds (S-10); push within 60 seconds (S-23); chat timeout 30 seconds (S-25); upload limit 10 MB (S-30); one family per user (S-02; multi-family is a proposed post-MVP feature, see PRD 07); 404 for another family's data (S-60); reply language rule above.

## 1. Account and family

### S-01 Sign up and sign in (P1)

As a parent, I can create an account and sign in on the phone.

- Required: email, password.
- Invalid email or a password shorter than 8 characters is rejected with a field error; no account is created.
- A duplicate email is rejected with an error.
- After sign-in, the app stores a bearer token and sends it on every API call (see `docs/decision/0004-ionic-react-mobile-ui.md`).
- An API call without a valid token returns 401 and returns no family data.
- After the app restarts, I am still signed in until I sign out.

### S-02 Create a family (P1)

As a parent, I can create a family so my data has a home.

- Required: family name (1–60 characters).
- The creator becomes the family's owner and its first parent.
- A family gets a unique `family_id`; every row created later carries it.
- A user belongs to exactly one family in the MVP; creating a second family is rejected.

### S-03 Add family members (P1)

As a parent, I can add family members so tasks can be assigned to them.

- Required: display name, role (`parent` or `member`).
- Optional login: email. If no account exists for the email, I also set an initial password (8 characters or more) and the account is created. If the email belongs to an existing registered user without a family, Kinora attaches that account to my family — the member keeps their own password. An email whose user already belongs to a family is rejected. There is no invite email in the MVP.
- A member with login signs in with that email and password and sees only their own family.
- A member without login cannot sign in; their reminders go to the parents (see Conventions).
- Display names are unique within a family; a duplicate is rejected.
- The family screen lists all members and shows who has a login.
- Removing a member keeps their past tasks but unassigns open ones.
- Only a parent can add or remove members.
- The creator of a family is its owner and cannot be removed from their own family, even by another parent.

## 2. Tasks (agent, chat)

All stories in this section are triggered from the app chat and handled by the Kinora agent. The agent has `maxTurns` = 6.

### S-10 Add a task by chat (P1, P2)

As a member, I can tell the chat to add a task and have it assigned.

- Example: "add a task for Dika to clean his room by Saturday".
- The agent calls `add_task` with title, assignee and, when given, due date or repeat rule.
- The reply confirms the task: title, assignee, and due date or repeat.
- The task appears in the task list screen within 2 seconds of the reply.
- The task is saved with `family_id`, creator and `created_at`.
- A task with a due date gets one reminder at 08:00 WIB on the due date, sent to the reminder recipients (see Conventions).
- A task without a due date gets no reminder.

### S-11 Ask for clarification when ambiguous (P1)

As a member, I get a question back instead of a wrong guess when my request is unclear.

- If the assignee is not a family member, or matches two members, the agent asks which one and creates nothing.
- If a date is missing or vague for a request that needs one, the agent asks for it and creates nothing. Vague means no exact day can be computed, for example "soon" or "later".
- Relative dates resolve in WIB from the day the message is received. With today = Wednesday 18 Nov 2026:
  - "tomorrow" → Thu 19 Nov 2026
  - "next Friday" → Fri 27 Nov 2026
  - "on the 20th" → Fri 20 Nov 2026 (the next 20th that is today or later)
- After I answer, the agent completes the original request without me repeating it.

### S-12 Write tools only for family members (P1)

As a member, I know the agent only changes data for people in my family.

- Every write tool (`add_task`, `complete_task`, `add_reminder`, `add_bill`, `pay_bill`, `add_expense`, `add_event`) rejects an assignee, recipient or payer who is not a member of the caller's family.
- A rejected call creates no row and the agent tells me why.

### S-13 Recurring task (P1)

As a member, I can create a repeating task.

- Example: "remind Dika to take out the trash every Monday".
- Required: title, assignee, repeat (`daily`, `weekly` with weekday, or `monthly` with day 1–31).
- Monthly with day 31 in a month with fewer days falls on the last day of that month (30, or 28/29 in February).
- Each occurrence gets one reminder at 08:00 WIB on its due date (as in S-10).
- Completing one occurrence does not complete future ones; the next occurrence is created.
- The task list shows the next due date.

### S-14 List tasks (P1, P2)

As a member, I can see tasks by asking or by opening the task screen.

- `list_tasks` supports filters: assignee, status (`open`, `done`), due date range.
- "what is Dika supposed to do today?" returns only Dika's open tasks due today.
- The task screen shows open tasks sorted by due date, earliest first; overdue tasks are marked.
- A family with no tasks shows an empty state, not an error.

### S-15 Complete a task (P1, P2)

As a member, I can mark a task done by chat or by tapping it.

- `complete_task` sets status `done` and records who completed it and when.
- If the title matches more than one open task, the agent asks which one.
- If no open task matches, the agent says so and changes nothing.
- A done task disappears from the open list and shows under done.
- Completing a task cancels its unsent reminders.

## 3. Reminders (agent, scheduler)

### S-20 Add a reminder by chat (P1, P2)

As a member, I can ask for a reminder at a time.

- Example: "remind me to call the dentist tomorrow at 10".
- The agent calls `add_reminder` with text, fire time and recipients (default: the requester). A repeating bill uses `add_bill` instead (S-21).
- A reminder with no time given uses 08:00 WIB on that day.
- A reminder in the past is rejected and the agent asks for a new time.
- The reply confirms text, date, time and recipients.

### S-21 Add a bill (P2)

As a member, I can add a one-time or monthly bill and be reminded before it is due.

- Example: "the internet bill is Rp350.000, due on the 31st every month".
- The agent calls `add_bill`.
- Required: name, amount (Rp, whole number greater than 0), repeat (`once` or `monthly`), and due date (for `once`) or due day 1–31 (for `monthly`). Optional: category, payer (default: the requester), visibility (default `shared`).
- If the due day is 31 and the month has 30 days, the due date falls on the last day of that month. February uses 28 or 29.
- Reminders follow the default rule: 08:00 WIB, 3 days before the due date and on the due date itself, sent to the payer.
- If the 3-days-before date falls in the previous month, it is still computed from the real due date. Example: due 1 Dec → reminders 28 Nov and 1 Dec.
- Missing or invalid fields (amount 0, due day 0 or 32) are rejected and the agent asks for the missing value.

### S-22 List reminders (P1, P2)

As a member, I can see upcoming reminders.

- `list_reminders` returns upcoming reminders for the family, soonest first, with text, fire time, recipients and repeat.
- Past and already-fired reminders are not listed unless I ask for history.
- `list_reminders` respects visibility: private items of other members are not listed.
- The Reminders segment of the Agenda lists the same upcoming reminders (`GET /api/reminders`); the creator or a parent can delete a plain reminder before it fires (the reminders of a bill, event or task go with that item). The detail page of a bill, event or task shows its own upcoming reminders.

### S-23 Push notification arrives on time (P2)

As a recipient, I get a push notification on my phone at the scheduled time.

- The scheduler runs without calling an LLM.
- The notification is sent within 60 seconds of the fire time.
- Only the recipients get it (see Conventions); other members and other families get nothing.
- The notification text matches the reminder text.
- A reminder fires once per scheduled time; a restart of the API does not send it twice.
- Tapping the notification opens the detail of that reminder, or of its task if it belongs to one.
- Demo check: works on the Android test device.

### S-24 Register device for push (P2)

As a member with login, I can allow notifications so reminders reach me.

- On first sign-in the app asks for notification permission.
- The device FCM token is saved to my user.
- If I deny permission, the app still works and shows a hint that reminders will not arrive.
- Signing out removes the token for that device.

## 4. Bills, expenses and events (agent, chat)

All stories in this section follow the visibility rule: a `private` record is visible only to the member who created it ([data-model.md](data-model.md)).

### S-26 List bills (P2)

As a member, I can see which bills are due and which are paid.

- Example: "which bills are still unpaid this month?".
- The agent calls `list_bills` with optional filters: status (`unpaid`, `paid`), month, category.
- Each bill shows name, amount, next due date, payer and whether the current period is paid.
- Inactive bills are not listed.

### S-27 Mark a bill as paid (P2)

As a member, I can record that a bill was paid.

- Example: "I paid the electricity bill, Rp420.000".
- The agent calls `pay_bill` with bill, period (default: the current unpaid period) and amount (default: the bill amount).
- One payment per bill period; paying a paid period again is rejected with a message.
- Paying cancels the period's unsent reminders.
- If the bill name matches more than one bill, the agent asks which one.

### S-28 Add an expense (P2)

As a member, I can record money I spent.

- Example: "I spent Rp85.000 at Indomaret today for groceries".
- The agent calls `add_expense` with amount (Rp, greater than 0), date (default: today), optional category and note, spent by (default: the requester), visibility (default `shared`).
- An unknown category is created on the fly; the reply names it.
- The agent calls `list_expenses` for questions like "what did we spend on groceries this week?", filtered by date range and category. It may give a sum; there are no charts, budgets or reports.

### S-29 Add and see events (P2)

As a member, I can add an event and see what is coming.

- Example: "school trip for Dika on 5 Dec, all day".
- The agent calls `add_event` with title, start (date or date-time), optional end, location, attendee and visibility (default `shared`).
- An event gets one reminder at 08:00 WIB on its day, to the attendee (or the parents if the attendee has no login).
- `list_events` returns upcoming events, soonest first, with optional date range and attendee filters.
- An end before the start is rejected.
- The creator or a parent can delete an event from its detail page (D1) after a confirmation; its reminders are deleted with it. A member cannot delete someone else's event (403).

## 5. Chat screen

### S-25 Chat with the Kinora agent (P2)

As a member, I can send a message and see the reply.

- The message appears immediately in the thread; the reply appears when the agent finishes.
- While waiting, the app shows a typing or loading state.
- If the API fails or times out (30 seconds), the app shows an error and a retry button. A retry of the same message does not create a duplicate task or reminder.
- Conversation history is kept per member and survives an app restart.
- The reply uses the language of my message (see Conventions).
- The agent never replies with another family's data.

## 6. Document Intake (workflow)

### S-30 Upload a document in chat (P4)

As a member with login, I can send a photo or PDF in chat, such as a school letter, bill or receipt, so the family has it as context.

- The chat has an attach button with camera and gallery picker (photo: JPEG, PNG or WebP; PDF support comes later, see `docs/decision/0013-document-intake-choices.md`).
- Unsupported file types and files over 10 MB are rejected with a message.
- Any member with login can upload, kids included. The uploader is saved on the document.
- Uploading needs no approval. The document is saved to the knowledge base and is searchable once processing finishes (S-33).
- Document status: `processing`, then `saved`, `needs approval` (it has action items, see S-32) or `failed`.
- The agent replies in the chat with what it read, for example "Saved: Indomaret receipt, 12 Nov 2026, Rp85.000".

### S-31 Fixed intake steps (P4)

As a member, I get the same processing every time.

- Steps run in this order: read text (vision), classify, chunk + embed, extract action items, ask for approval, create records.
- Classify returns exactly one of `school`, `bill`, `other`.
- Chunk + embed makes the document searchable right away, with no approval.
- Extraction returns JSON that passes the schema: for each item a kind (`task`, `bill`, `event` or `expense`), a title, optional date, optional amount (Rp), optional deadline.
- An `expense` item (a receipt) is recorded right away as an expense, spent by the uploader, with no approval. Expenses trigger no reminders, so a misread costs no missed deadline; the uploader or a parent can delete it.
- If there are no other items, the run ends with status `saved` and skips the approval step.
- Each step is a span in Lens (see S-70).
- If a step fails, the document becomes `failed` with the failed step named, its chunks are removed, and no task or reminder is created.

### S-32 Approve or edit the proposal (P4)

As a parent, I review action items before any task, bill, event or reminder is created from a document.

- When extraction finds action items, a proposal card is shown to the parents, for example "Trip 5 Dec · pay Rp150k by 1 Dec", with **Approve**, **Edit** and **Reject** buttons. The uploader sees "waiting for a parent" if they are not a parent.
- Approval gates tasks, bills, events and their reminders. Expenses do not need it (S-31). The document stays searchable either way.
- Nothing is created until a parent approves; the run stays suspended.
- Each item's assignee defaults to the parent who approves. Edit lets me change title, date, amount and assignee of each item, or remove an item, before approving.
- Approve creates one record per item by its kind (task, bill or event), linked to the document. Items with a due date get reminders by the default rule (08:00 WIB, 3 days before and on the due date).
- Reject creates no records or reminders; the document becomes `saved`.
- Approving twice does not create duplicates.
- A pending proposal survives an API restart.

### S-33 Uploaded documents become searchable (P4)

As a member, I can ask about a document right after it is uploaded.

- After chunk + embed, each chunk has `family_id`, `doc_type`, `source` and `date`, and chat questions can cite it.
- Example: after a kid uploads a receipt, "how much was the Indomaret receipt on 12 Nov?" answers Rp85.000 and cites the receipt.
- The documents screen lists documents with type, date, uploader and status.

### S-34 Delete a document (P4)

As a parent, I can delete a document and its data.

- Deleting removes the file, its chunks and embeddings.
- Tasks and reminders already created from it stay but lose the link.
- After deletion, chat questions no longer cite it.
- Only a parent of that family can delete.

### S-35 Extraction accuracy on demo documents (P4)

As the team, we can show the workflow works on realistic documents.

- Of 5 demo letters and bills photographed in the app, at least 4 produce a correct proposal and, after approval, the right tasks.
- "Correct" means date, amount and deadline all match the hand label.

## 7. Household facts and questions (RAG)

### S-40 Remember a fact (P3)

As a member, I can tell the bot a household fact.

- Example: "remember that the Wi-Fi password is `hello123`".
- The agent calls `remember_note`. The fact is stored as a note with `family_id`, `doc_type` = `note`, `source` and `date`.
- The reply confirms what was saved.
- A fact is searchable in chat right away.

### S-41 Answer from family documents (P3)

As a member, I can ask a question and get an answer with its source.

- Example: "when does school end?".
- The agent calls `search_knowledge` for questions about family information.
- Retrieval filters by `family_id` first, then takes the top 5 chunks by similarity.
- The answer uses only the retrieved chunks and names the source (document title and date, or note).

### S-42 Say "I don't know" (P3)

As a member, I get an honest answer when the app has nothing.

- For a factual question, if no retrieved chunk answers it, the reply is the not-found phrase (see Conventions) and cites no source.
- Out-of-scope factual questions ("who won the football match?") get the not-found phrase.
- Small talk ("hi", "thanks") gets a short friendly reply, not the not-found phrase.
- Demo check: 3 of 3 prepared out-of-scope questions are refused.
- The agent never states a family fact that is not in a retrieved chunk.

## 8. MCP producer

### S-50 Connect Claude Desktop to my family data (P5)

As a parent, I can connect an MCP client to my family's Kinora server.

- The server exposes `list_tasks`, `add_task` and `search_family_knowledge`.
- Access needs a per-family token; a missing or wrong token is rejected and returns no data.
- A token works for exactly one family. Only a parent can issue, revoke and re-issue it.
- Demo check: Claude Desktop connects and calls at least 2 tools successfully.
- The tools reuse the same logic as the agent's tools, so results match the app.

## 9. Safety and privacy

### S-60 No data across families (P1, all phases)

As a parent, I know another family can never see my data.

- One server can host several families (see PRD 04 and 07). Every query for tasks, reminders, documents, chunks, chat and members includes `family_id`.
- Two-family test: with families A and B seeded, no API call, agent answer or MCP call as A returns any B row. Required result: 0 leaks.
- A request for another family's record returns 404 and no data.
- Logs do not contain document text, chat content or passwords. Postgres and Lens are self-hosted only.

### S-61 Parent approval protects me from misread photos (P4)

As a parent, I know a wrong date from a bad photo never becomes a reminder by itself.

- No task or reminder from a document is created without S-32 approval.
- Items the model could not read (missing date or amount) are shown as empty fields for me to fill in; they are never guessed.

## 10. Tracing and evals

### S-70 See every step in Lens (P1, P4)

As a developer, I can see what a run did.

- Every generation, tool call and workflow step is a span in Lens.
- A span shows latency; a run shows cost per message and failed tool calls.
- Demo check: 100% of demo runs have traces.

### S-71 Run evals with one command (P6)

As a developer, I can measure quality with `pnpm eval`.

- The command runs 35 cases: 10 extraction, 15 tool routing (one per agent tool), 10 RAG answers (decision 0015).
- Cases come from the anonymized samples in the repo; no real family data.
- Extraction is scored by exact match per field against hand labels.
- Tool routing is scored by comparing to the expected tool call and arguments.
- RAG is scored by an LLM judge with a rubric (correct, grounded, source cited, not-found phrase when nothing fits).
- Scores are written to Lens.
- Targets: extraction ≥ 80% of fields, tool routing ≥ 85%, RAG ≥ 75%.
- A failing case found in testing can be added to the set without changing eval code.

## 11. Open source

### S-80 Run from a clean clone (P6)

As a self-hoster, I can run Kinora by following the README.

- The repo has an MIT license, README, Docker Compose (API, Postgres, Lens), app build steps and sample data.
- On a clean clone, following the README alone brings up the API, Postgres and Lens.
- The README lists the Android build steps and the iOS simulator steps.
- No real family data is shipped; samples are anonymized.

## 12. Real use

### S-90 One real family uses it (P6)

As the team, we show the app works in real life.

- At least one test family uses the app.
- They create at least 10 tasks or reminders and upload at least 3 documents.
- Any wrong agent run found during testing is added as an eval case (S-71).

## Coverage check

| PRD section 09 criterion | Stories                                                                     |
| ------------------------ | --------------------------------------------------------------------------- |
| Course requirements      | S-31, S-41, S-50, S-70, S-71                                                |
| Mobile app               | S-01, S-03, S-14, S-25, S-30                                                |
| Workflow                 | S-31, S-32, S-35                                                            |
| Agent                    | S-10, S-14, S-15, S-20, S-21, S-22, S-26, S-27, S-28, S-29, S-41 (15 tools) |
| Reminders                | S-21, S-23                                                                  |
| RAG                      | S-41, S-42                                                                  |
| MCP                      | S-50                                                                        |
| Evals                    | S-71                                                                        |
| Tracing                  | S-70                                                                        |
| Safety                   | S-60                                                                        |
| Real use                 | S-90                                                                        |
| Open source              | S-80                                                                        |
