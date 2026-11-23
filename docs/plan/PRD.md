# Kinora MVP — PRD v3

Nov 18, 2026 · @Gugun

Kinora is an open-source mobile app for iOS and Android that keeps families organized. It turns chat messages and photos of school letters or bills into tasks and reminders, and answers questions from a family's own documents. It is built with [anvia.dev](http://anvia.dev), MIT-licensed and self-hostable, so a family's data stays on a server they control. One server can host several families (for example relatives or test families); their data is kept apart by `family_id`.

## 01 Problem + user

**Who hurts:** the parent who keeps the family organized. School letters, bills, appointments and chores arrive on paper and across many chats, and that parent has to remember all of it. Other family members (kids, partner) forget chores and keep asking the same questions.

**What it costs:**

- **Missed deadlines:** school fees, permission slips, bill due dates. These lead to late fees and last-minute scrambles.
- **Time:** the parent re-types dates into reminders and answers the same questions ("what's the Wi-Fi password?", "when is the trip?") several times a week.
- **Friction:** chores are forgotten, so the same people get nagged again and again.

_Assumption to check with test families: this admin work takes about 1–2 hours a week, and about one deadline is missed each month._

## 02 Trigger → output

| Trigger (what starts a run)                                                                                   | Handled by                  | Output (what comes out)                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Photo or PDF sent in chat by any family member (camera or file picker), e.g. a school letter, bill or receipt | Document Intake workflow    | The doc is saved to the knowledge base right away. If it has action items, a parent gets a proposal card ("Trip 5 Dec · pay Rp150k by 1 Dec") with Approve / Edit buttons; once approved, tasks and reminders are created |
| Chat message in the app, e.g. "remind Dika to take out the trash every Monday"                                | Kinora agent                | Task created and assigned; it shows in the task list, with a confirmation reply                                                                                                                                           |
| Question in chat, e.g. "when does school end?"                                                                | Kinora agent + RAG          | Answer with the source doc cited, or "I don't know"                                                                                                                                                                       |
| Scheduled time                                                                                                | Reminder scheduler (no LLM) | Push notification to the assigned family members                                                                                                                                                                          |

## 03 Workflow + agent

The intake **workflow** runs the same steps in the same order every time. The **agent** chooses its own tools. Both run on `@anvia/core` with a provider adapter, and they share the same tools.

### Workflow: Document Intake

Fixed steps; the LLM does work inside a step but never chooses the next step.

| #   | Step                                                          | Kind                   |
| --- | ------------------------------------------------------------- | ---------------------- |
| 1   | Read text from the photo or PDF (vision)                      | LLM                    |
| 2   | Classify: school / bill / other                               | LLM, fixed label set   |
| 3   | Chunk + embed into the knowledge base                         | Fixed code             |
| 4   | Extract action items: dates, amounts, deadlines (JSON schema) | LLM, structured output |
| 5   | Ask the parent to approve (`requiresApproval`, run suspends)  | Human gate             |
| 6   | Create tasks, reminders, bills, events or expenses            | Fixed code             |

### Agent: Kinora Assistant

It handles any chat message in the app. The agent decides which tool to call (or none), with which arguments, and when it is done (`maxTurns` = 6).

- **Tools:** `add_task`, `list_tasks`, `complete_task`, `add_reminder`, `list_reminders`, `add_bill`, `list_bills`, `pay_bill`, `add_expense`, `list_expenses`, `add_event`, `list_events`, `remember_note`, `search_knowledge`
- **Guardrails:** write tools only for registered family members; it asks a clarifying question when a date or person is ambiguous.

### Family records

Besides tasks and reminders, Kinora records **bills** (once or monthly, with paid periods), **expenses** (for example from a receipt) and **events** (for example a school trip). They come from chat (agent tools) or from Document Intake (expenses from receipts right away; bills and events after approval), are scoped by `family_id`, and are `shared` or `private`. Recording only: no payment processing, budgets or reports. Tables: [data-model.md](data-model.md).

## 04 RAG data

| Document type                                                              | From where                                  | How many (MVP) |
| -------------------------------------------------------------------------- | ------------------------------------------- | -------------- |
| School letters, calendars, timetables                                      | Photos or PDFs sent through Document Intake | ~10            |
| Bills and receipts (electricity, internet, school fees)                    | Photos or PDFs sent through Document Intake | ~10            |
| Household facts (Wi-Fi, doctor's and teacher's phone numbers, house rules) | "Remember that…" messages to the bot        | ~20 notes      |

That's about 40 sources, a mix of anonymized samples (shipped in the repo for demos and evals) and real test-family documents.

- **Store:** Qdrant (vectors), Postgres (source records). See `docs/decision/0005-qdrant-vector-store.md`. Each chunk carries `family_id`, `doc_type`, `source` and `date`.
- **Embeddings:** a local embedding model, so no extra API is needed.
- **Retrieval:** filter by `family_id` first, then top-5 similarity search.
- **Answering:** the agent answers only from retrieved chunks, cites the source, and says "I don't know" otherwise.

## 05 MCP

**Choice: Producer, a server we build.** Kinora exposes each family's data through its own MCP server (`@modelcontextprotocol/sdk`, see `docs/decision/0014-mcp-server-sdk.md`), so any MCP client (Claude Desktop, another agent) can use it.

|                 | Producer (chosen)                                                | Consumer (later)                                                   |
| --------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------ |
| What            | Kinora MCP server                                                | The Kinora agent uses an external server, e.g. Google Calendar MCP |
| Tools           | `list_tasks`, `add_task`, `search_family_knowledge`              | Read and write calendar events                                     |
| Auth            | Per-family token                                                 | Google OAuth                                                       |
| Why now / later | We own both ends and reuse the bot's tools; no third-party setup | Useful for two-way calendar sync, but adds OAuth work              |

## 06 Evals + tracing

**Tracing: Lens (self-hosted).** Every generation, tool call and workflow step is a span in Lens. This shows latency, cost per message and failed tool calls.

**Evals:** 35 cases (see `docs/decision/0015-evals.md`) built from the anonymized samples in the repo. They run with one command (`pnpm eval`), and the results go to Lens.

| Eval                  | What is correct                                                                       | How we score                                  | Cases            |
| --------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------- | ---------------- |
| Extraction (workflow) | Dates, amounts and deadlines match the letter or bill                                 | Exact match per field against hand labels     | 10               |
| Tool routing (agent)  | Right tool with the right arguments                                                   | Compare to the expected tool call             | 15, one per tool |
| RAG answers           | Correct, grounded in retrieved chunks, source cited; "I don't know" when nothing fits | LLM judge with a rubric, spot-checked by hand | 10               |

When a run goes wrong in testing, we add that case to the eval set.

## 07 Risks + scope

| What may fail                                                       | Mitigation                                                                                                                                       |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vision misreads phone photos, so a wrong date gets a wrong reminder | Parent approval before anything is created; extraction evals                                                                                     |
| Sensitive data leaks across families or to logs                     | `family_id` filter on every query; self-hosted Postgres and Lens; delete-doc command                                                             |
| Agent invents an answer                                             | Grounded-only rule plus RAG evals; "I don't know" fallback                                                                                       |
| The mobile app adds scope (screens, push, device builds)            | Only 4 screens (chat, tasks, documents, family); one React codebase for both platforms via Capacitor; test on Android first                      |
| Scope is too big to finish                                          | Build in this order: backend agent → app chat → RAG → workflow → MCP → evals. If time runs short, cut MCP write tools and `@anvia/durable` first |
| API cost grows during testing                                       | A smaller, cheaper model for simple steps; cost per message tracked in Lens                                                                      |

**We will not build (MVP):** App Store / Play Store release (test builds only), web dashboard, payment processing (no money moves through Kinora), budgets or spending reports, calendar sync (later, via MCP consumer), voice messages, medical documents, a hosted SaaS version (self-host only), a user joining more than one family (proposed post-MVP — the MVP keeps one family per user; supporting several needs a family switcher, a family selection in the session, and every guard and query to follow that selection).

## 08 Tech stack

The repo is a pnpm workspace monorepo (`apps/*` deployables, `packages/*` shared `@apeii/*` libraries, consumed as TypeScript source). Status: **In repo** = already in this project, **New** = to add for Kinora. Rules for each part live in `docs/rules/`.

### Monorepo + tooling

| Item            | Choice                                           | Status  |
| --------------- | ------------------------------------------------ | ------- |
| Language        | TypeScript 7, ESM (`"type": "module"`)           | In repo |
| Package manager | pnpm workspaces                                  | In repo |
| Lint / format   | oxlint, oxfmt, custom lint plugins in `tooling/` | In repo |
| Local runner    | `tsx`                                            | In repo |

### Mobile app (`apps/mobile`)

| Item               | Choice                                                                                                                                                     | Status                            |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| App framework      | React 19 + Vite                                                                                                                                            | In repo (same as `apps/platform`) |
| UI components      | Ionic React (`@ionic/react`): native-style iOS and Material components, page transitions, back gesture (see `docs/decision/0004-ionic-react-mobile-ui.md`) | New                               |
| Routing            | React Router via `@ionic/react-router` (Ionic page transitions need it; not TanStack Router)                                                               | New                               |
| Styling            | Ionic theme variables; Tailwind 4 only for small layout utilities                                                                                          | New                               |
| Icons              | Ionicons                                                                                                                                                   | New                               |
| Auth client        | better-auth client with bearer token stored in Capacitor Preferences                                                                                       | New                               |
| Native shell       | Capacitor, one codebase for iOS and Android (see `docs/decision/0003-capacitor-mobile-app.md`)                                                             | New                               |
| Native plugins     | Capacitor Camera, Push Notifications                                                                                                                       | New                               |
| Push notifications | Firebase Cloud Messaging                                                                                                                                   | New                               |

The app only talks to the backend API, so it stays a thin client. It does not use `@apeii/ui`; that package stays for the web app (`apps/platform`). Apps never import from other apps.

### Backend API (`apps/api`)

| Item               | Choice                                        | Status  |
| ------------------ | --------------------------------------------- | ------- |
| HTTP framework     | Hono + `@hono/node-server`                    | In repo |
| Input validation   | zod + `@hono/zod-validator`                   | In repo |
| Auth               | better-auth, email + password                 | In repo |
| Layout             | `src/module/:name/{router,schema,service}.ts` | In repo |
| Reminder scheduler | Scheduled job, no LLM, sends FCM push         | New     |

### Data

| Item                 | Choice                                                                        | Status  |
| -------------------- | ----------------------------------------------------------------------------- | ------- |
| Database             | Postgres 17 (Docker Compose)                                                  | In repo |
| ORM + migrations     | Drizzle ORM, drizzle-kit, `postgres` driver (`@apeii/db`)                     | In repo |
| Vector store         | Qdrant, in Docker Compose (see `docs/decision/0005-qdrant-vector-store.md`)   | In repo |
| Embeddings           | `multilingual-e5-small`, local (see `docs/decision/0012-local-embeddings.md`) | In repo |
| Doc and chunk tables | `family_id`, `doc_type`, `source`, `date` on every chunk                      | New     |

### Agent + workflow (`@apeii/agents`)

| Item                     | Choice                                                                                                                                                                                            | Status  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Agent framework          | anvia.dev `@anvia/core`                                                                                                                                                                           | In repo |
| LLM provider             | `@anvia/openai`; models set in `harness.config.ts` (`gpt-5`, `gpt-5-mini`)                                                                                                                        | In repo |
| Agent memory             | `@anvia/memory-drizzle`                                                                                                                                                                           | In repo |
| Prompt + config          | `prompts/system.md`, `harness.config.ts` (see `docs/decision/0002-harness-config.md`)                                                                                                             | In repo |
| Tools and plugins        | `packages/agents/src/tools` (core), `@apeii/plugins-client`, `plugins/` (Kinora tools, see decision 0011)                                                                                         | In repo |
| Kinora tools             | `add_task`, `list_tasks`, `complete_task`, `add_reminder`, `list_reminders`, `add_bill`, `list_bills`, `pay_bill`, `add_expense`, `list_expenses`, `add_event`, `list_events`, `search_knowledge` | New     |
| Document Intake workflow | Fixed steps with a human approval gate                                                                                                                                                            | New     |
| Durable runs             | `@anvia/durable`, so a run can suspend for approval                                                                                                                                               | New     |

### MCP

| Item                  | Choice                                                        | Status |
| --------------------- | ------------------------------------------------------------- | ------ |
| MCP server (producer) | `@modelcontextprotocol/sdk` (decision 0014), per-family token | New    |

### Evals + tracing

| Item            | Choice                                                           | Status                               |
| --------------- | ---------------------------------------------------------------- | ------------------------------------ |
| Tracing         | Lens (self-hosted), `@apeii/observability` wraps `@anvia/lens`   | In repo                              |
| Lens stack      | Own Docker Compose in `infra/lens/`                              | In repo                              |
| Evals           | anvia evals in `packages/agents/src/evals`, run with `pnpm eval` | Folder in repo, cases and script New |
| Local debugging | anvia Studio                                                     | New                                  |

### Deployment

| Item          | Choice                                              | Status                                                |
| ------------- | --------------------------------------------------- | ----------------------------------------------------- |
| Containers    | Docker Compose: API, Postgres, Qdrant, Lens         | Postgres, Qdrant and Lens in repo (`infra/`), API New |
| Mobile builds | Android test build, iOS simulator; no store release | New                                                   |

Details will be in a separate tech spec.

## 09 Success criteria

The MVP is done when every row below can be shown in a live demo or a repo check.

| Area                | Criterion                                                                                                        | Target                                                              |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Course requirements | [anvia.dev](http://anvia.dev) agent, 1 workflow + 1 agent, RAG, MCP producer, Evals + Lens                       | All five work in one end-to-end demo                                |
| Mobile app          | The React + Capacitor app runs on a real phone with chat, tasks, documents and family screens                    | Android test build installed and working; iOS runs in the simulator |
| Workflow            | Sample letters and bills photographed in the app produce a correct proposal and, after approval, the right tasks | ≥ 4 of 5 demo documents                                             |
| Agent               | Common requests (tasks, reminders, bills, expenses, events) handled in the app chat                              | Works for each of the 15 tools                                      |
| Reminders           | Push notification arrives at the scheduled time                                                                  | Works on the Android test device                                    |
| RAG                 | Answers cite their source; out-of-scope questions get "I don't know"                                             | 3 of 3 out-of-scope questions refused                               |
| MCP                 | Claude Desktop connects to the Kinora MCP server and calls its tools                                             | ≥ 2 tools called successfully                                       |
| Evals               | 35-case set runs with one command; scores visible in Lens                                                        | Extraction ≥ 80% of fields, tool routing ≥ 85%, RAG ≥ 75%           |
| Tracing             | Every step of a demo run is visible as a span in Lens                                                            | 100% of demo runs traced                                            |
| Safety              | Queries never return another family's data                                                                       | 0 leaks in a two-family test                                        |
| Real use            | At least one test family uses the app for real                                                                   | ≥ 10 tasks or reminders and ≥ 3 documents                           |
| Open source         | Public repo with an MIT license, README, Docker Compose, app build steps and sample data                         | Runs from a clean clone by following the README                     |
