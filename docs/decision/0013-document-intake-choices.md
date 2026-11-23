# 0013 Document intake choices

Status: Accepted

## Context

M9 (document intake) lets a member photograph a school letter, bill or receipt and turns it into a searchable document and, for a parent, an approved proposal of tasks, bills and events. The PRD names `@anvia/durable` for the approval pause and lists PDF and camera support without fixing how. These choices were made with the owner before building.

## Decision

- **Approval gate in Postgres, not `@anvia/durable`.** The extracted items are stored in `documents.proposal` with `status = needs_approval`. Approve is one API call that creates the records and clears the proposal, so a second approve adds nothing, and a pending proposal survives an API restart because it is in the database. Nothing is running while a proposal waits, so there is no agent run to suspend. `@anvia/durable` would need an upgrade of `@anvia/core` (1.18.0 to 1.19.1 or newer), the `pg` driver and a second schema, and it is marked experimental. The PRD already lists it as the first thing to cut.
- **Photos only for now.** JPEG, PNG and WebP, at most 10 MB. A PDF is rejected with a clear message (`unsupported-type`). PDF support (text layer or page rendering) needs a new dependency and is a follow-up.
- **Camera with `@capacitor/camera`.** The Camera row takes a photo; the second row picks a photo from the gallery with the same plugin. Photos are resized to at most 2000 px wide so uploads stay small and the vision model gets enough detail.
- **Files on local disk.** The API writes uploads under `UPLOAD_DIR` (default `data/uploads`, git-ignored) as `<family_id>/<document_id>.<ext>`. The stored name never comes from the client. A Docker volume for this folder comes with M12.
- **The workflow is an `@anvia/core` `Pipeline`.** Its stages (read, classify, embed, extract) are the steps of PRD section 03, already in the installed library, and `lens.pipelineObserver()` turns each stage into a Lens span. One chat model (`harness.config.ts`, `zai-org/GLM-5.3-Flash` locally) reads the photo and does the classify and extract steps.
- **Upload validation.** The API checks the size and the file's first bytes (JPEG, PNG or WebP signature), not the name or the type the client declares; the client's file name is only used as the title.

## Consequences

- The "survives an API restart" requirement is met by the database, not by a durable runtime. If long agent runs that must pause appear later, `@anvia/durable` can be added in its own decision.
- A family with only PDFs cannot upload them until the PDF follow-up.
- Self-hosting must mount `UPLOAD_DIR` on persistent storage.
