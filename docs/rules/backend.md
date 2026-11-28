# Backend (`apps/api`)

Stack: Hono, zod, `@hono/zod-validator`.

## Layout

```
src/index.ts                 # starts the server only
src/app.ts                   # creates the Hono app, mounts middleware and module routers
src/middleware/              # HTTP code used by more than one module (see docs/decision/0007-api-shared-folders.md)
  family-guard.ts            # requireFamily(): session (401), family_members row (404), parent-only (403); sets userId, familyId, memberId, role
src/module/:module-name/
  router.ts                  # Hono routes, validation with zValidator, no business logic
  schema.ts                  # zod schemas and inferred types
  service.ts                 # business logic, no Hono imports
  router.test.ts             # one test file per module, next to its router
```

The agent tools of the bill, expense, event, task, reminder and knowledge modules live in `plugins/<name>` (`@apeii/plugin-<name>`, see `docs/decision/0011-kinora-plugins.md`), together with the zod input schemas that `router.ts` imports. Their `service.ts` stays here and implements the plugin's `<Name>Service` contract; `module/chat/service.ts` passes the services to `runAgent` (`satisfies <Name>Service`).

## Rules

- `router.ts` parses input with `zValidator` using schemas from `schema.ts`, calls `service.ts`, returns the response.
- `service.ts` never touches the Hono context (`c`). It takes plain values and returns plain values.
- Export one Hono instance per module router and mount it in `src/app.ts`.
- Validate all external input (json, query, params) with zod.
- Only add files beyond these three when a module truly needs them.
- Each module has its own `router.test.ts`. Tests call the app over HTTP, not mocks.
- `src/leak.test.ts` is the two-family leak test (M12.2): family B goes through every API route, every chat tool and the MCP tools and must never see or change family A's data. A new route, tool or MCP tool that reads or changes family data gets a line there.
- Shared HTTP code goes in `src/middleware/` only when two modules use it. Do not add `core/`, `utils/`, or `services/` until a second real use exists.
- Every family-scoped route mounts `requireFamily` from `src/middleware/family-guard.ts`. It resolves the signed-in user (401), loads the caller's `family_members` row (404 when there is none), enforces parent-only access (403), and sets `userId`, `familyId`, `memberId` (the caller's `family_members.id`, used for `created_by` and `paid_by`) and `role` on the context. Every query uses that `family_id`, never a value from the request.

## Auth

`module/auth` wraps better-auth (email + password) with the bearer plugin. `service.ts` holds the `auth` instance and `router.ts` mounts its handler at `/api/auth/*`; there is no `schema.ts` because better-auth validates its own input. Auth tables live in `packages/db`. Sign-up and sign-in return the session token in the `set-auth-token` header; the app sends it back as `Authorization: Bearer`. A route that requires a session returns 401 without a valid token.

CORS is applied to `/api/*` from `src/middleware/cors.ts` for the web app, the mobile dev server and the Capacitor origins (`capacitor://localhost`, `https://localhost`). An unknown origin is not allowed. Env: `BETTER_AUTH_SECRET` (set it outside dev), `BETTER_AUTH_URL`, `PLATFORM_URL`, `MOBILE_URL`.

## Reminders

`module/reminder` serves `GET /api/reminders` (upcoming, same visibility rules as `list_reminders`) and `DELETE /api/reminders/:id`, which cancels a plain reminder that has not fired for all its recipients (creator or parent only; a bill, event or task reminder is refused with 409). `service.ts` creates a bill's reminders (08:00 in the family timezone, 3 days before the due date and on it; past times are skipped) and cancels them when the period is paid, an event's one reminder (08:00 on its first day, to the attendee or the creator; parents when that member has no login) and a task's one reminder (08:00 on its due date, to its assignee). `add_reminder` and `list_reminders` (`plugins/reminder/tools.ts`, calling `service.ts`) set and list plain reminders at a day and time; a time in the past is rejected. Completing a task cancels its unsent reminders and, for a repeating task, creates the next occurrence (strictly after today) with its own reminder. `scheduler.ts` runs from `src/index.ts`: at start and then every minute it claims due rows with one `UPDATE ... SET sent_at` and sends them, so a restart never sends one twice. Each claimed row is pushed with `firebase-admin` (`reminder/push.ts`) to the recipient's `push_tokens`; tokens FCM reports dead are deleted. Without `FIREBASE_SERVICE_ACCOUNT_PATH` nothing is pushed and only a log line (ids only, never the text) is written. `module/push-token` registers (`PUT /api/push-tokens`) and removes (`DELETE`) a device token for the signed-in member.

## Knowledge (RAG)

`module/knowledge` has no router yet: `plugins/knowledge` gives the agent `remember_note` and `search_knowledge`, and `service.ts` implements them. `addNote` writes the Postgres `documents` row first (`doc_type` `note`, status `processing`), then embeds the text and upserts one point into the Qdrant collection `family_knowledge`, then sets the row to `saved`; if that fails the row is `failed` with `failed_step` `embed` and nothing is searchable. `searchKnowledge` embeds the question, filters by `family_id` and (`visibility` shared or `created_by` the caller), takes the top 5 and drops those under the score cut-off. `embed.ts` runs the local model and `qdrant.ts` talks to Qdrant over REST (`QDRANT_URL`, default `http://localhost:63333`). See `docs/decision/0012-local-embeddings.md`.

The knowledge tests need Qdrant running (`pnpm qdrant:up`); the first run downloads the embedding model.

## Documents

`module/document` receives photos: `POST /api/documents` (multipart field `file`, family guard first, then a 10 MB body cap) validates the size and the file's first bytes (JPEG, PNG or WebP; anything else, PDFs included, is `unsupported-type`), writes the file to `UPLOAD_DIR` (default `data/uploads`, git-ignored), or to Cloudflare R2 when `R2_*` is set (`docs/decision/0016-r2-upload-storage.md`), as `<family_id>/<document_id>.<ext>`; all file reads, writes and deletes go through `module/document/storage.ts` and inserts a `documents` row with status `processing`. The client's file name is only the title, never part of a path. The steps that read the photo (M9.2) and the approval gate (M9.4) build on this row; see `docs/decision/0013-document-intake-choices.md`.

After the upload response, `module/document/intake.ts` runs the Document Intake workflow as an `@anvia/core` `Pipeline` (`document-intake`, re-exported by `@apeii/agents`; `@apeii/observability` makes each stage a Lens span): **read** (vision model, text saved in `documents.text`), **classify** (`doc_type`, a short content title that replaces the file name as the citation, and the printed `doc_date`), **embed** (`knowledge/service.ts` `indexDocument`: chunks of at most 800 characters, one Qdrant point each, all sharing `source_id` = the document id) and **extract** (items as JSON checked by `proposalSchema`). `expense` items are recorded at once through `expense/service.ts` `createExpense` (spent by the uploader, `expenses.document_id` set, no reminder; one without an amount is dropped, the same amount on the same day is recorded once because the model can list a receipt twice, and re-running the step replaces them instead of adding). Any other item goes to `proposal` with status `needs_approval`; with none left the status is `saved`. A failing step sets status `failed` with `failed_step` (`read`, `classify`, `embed` or `extract`) and removes the document's points. The LLM steps live in `packages/agents/src/intake.ts` (instructions are inline there; classify and extract run at temperature 0, which made the M9.6 demo check stable). The pipeline needs the vision-capable chat model from `harness.config.ts`; processing runs in the API process, so a document still `processing` after an API restart is not resumed yet.

`GET /api/documents/:id` returns a document the member may see (shared, or private and their own) with its `proposal`. Parents approve with `POST /api/documents/:id/approve` (the reviewed items: `task`, `event` or `bill`, each with what its record needs; `assigneeId` left out means the approving parent) or reject with `POST /api/documents/:id/reject`. Approve first claims the document in one update (`needs_approval` to `saved`, `proposal` cleared), so a second approve or a concurrent double tap gets 409 and creates nothing; then it creates each record through the task, event and bill services with `document_id` set, so they get their usual reminders. A task's amount is added to its title (tasks have no amount column). If creating a record fails the document goes back to `needs_approval`.

The Documents screens use `GET /api/documents` (the family's documents and notes the member may see, newest first), `GET /api/documents/:id` (also `text`, `hasFile` and `created`: the tasks, events, bills and expenses linked to it) and `GET /api/documents/:id/file` (the photo, for the preview). `DELETE /api/documents/:id` (parents) removes the Qdrant points first, so chat stops citing the document even if a later step fails, then the row (linked records keep existing with `document_id = null`), then the file. `POST /api/documents/:id/retry` puts a `failed` upload back to `processing` and runs the steps again (409 for any other status).

## MCP tokens

`module/mcp-token` issues the per-family token for the MCP server (S-50). `GET /api/mcp-token` returns whether one is active, when it was created and last used; `POST /api/mcp-token` revokes any active token and returns a new one (`kinora_` + 32 random bytes, base64url) once; `DELETE /api/mcp-token` revokes it. All three are parents only. `mcp_tokens` keeps only the SHA-256 hash, so a lost token cannot be shown again: the parent creates a new one.

## MCP server

`module/mcp/router.ts` serves MCP at `/mcp` (Streamable HTTP, stateless, JSON responses; see `docs/decision/0014-mcp-server-sdk.md`). Each request needs `Authorization: Bearer <token>` for an active `mcp_tokens` row (`mcp-token/service.ts` `useToken`, which also sets `last_used_at`); anything else is 401 with no data. Tools are the plugin tools registered with their plugin schema: `list_tasks`, `search_family_knowledge` (the knowledge plugin's `search_knowledge`) and `add_task`. Reads run as `{ familyId, memberId: token id }`, so only `shared` rows come back. `add_task` runs as the parent who created the token (`created_by`, and the default assignee) and always saves the task as `shared`, whatever visibility the client sends; it gets the usual reminders. A new MCP tool comes from a plugin, never written in the router.

Connect Claude Desktop through the `mcp-remote` bridge in `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "kinora": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "http://<api-host>:3000/mcp",
        "--allow-http",
        "--transport",
        "http-only",
        "--header",
        "Authorization:${KINORA_TOKEN}"
      ],
      "env": { "KINORA_TOKEN": "Bearer kinora_..." }
    }
  }
}
```

## Evals

`apps/api/evals/` holds the eval set (PRD 06, S-71). `samples/` has 10 made-up documents: each `.html` is the source and the `.png` next to it is what the evals upload. Re-render a sample after editing its HTML with headless Chrome: `"<chrome>" --headless=new --hide-scrollbars --window-size=840,900 --screenshot=<name>.png file://<abs path>/<name>.html`. Names, schools and shops are fictional; never add real family data. `cases/extraction.json` holds the hand labels: per document its `docType` and the expected items. An item's `kind` lists the accepted kinds (a school payment may be a `task` or a `bill`), `date` is the event day, due day, deadline or purchase day, and `amount` is whole rupiah.

`pnpm eval` runs the three suites (`pnpm eval extraction`, `tool-routing` or `rag` runs one); see `docs/decision/0015-evals.md` for how each is scored. `evals/run.ts` prints every case and the scores, reports each case score to Lens with its payloads (input, output and expected value; the cases are made-up data) and exits with 1 when a suite is below target. Each suite makes a throwaway family (`evals/family.ts`) and removes it at the end. To add a case, add an entry to the suite's JSON file in `cases/`: a labelled sample (`extraction.json`, with its HTML and PNG in `samples/`), a message with the expected tool and arguments (`tool-routing.json`; `{"contains": [...]}` matches free text, `"$seed.bill"` the seeded bill), or a question with its answer and source (`rag.json`; `"answer": null` for a not-found case, and its notes or documents under `knowledge`).
