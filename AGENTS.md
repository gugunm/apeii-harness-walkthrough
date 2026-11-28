# AGENTS.md

Constraints for anyone (human or AI) changing this codebase.

## What Kinora is

- Open-source (MIT), self-hostable mobile app for iOS and Android that keeps a family organized.
- Turns chat messages and photos of school letters or bills into tasks and reminders.
- Answers questions from the family's own documents, citing the source or saying "I don't know". Full scope: [docs/plan/PRD.md](docs/plan/PRD.md).

## Tech stack

Details and status of each item: PRD section 08 ([docs/plan/PRD.md](docs/plan/PRD.md)).

- Monorepo: pnpm workspaces, TypeScript, ESM, oxlint + oxfmt.
- Mobile (`apps/mobile`): React + Vite, Ionic React, Capacitor.
- Web (`apps/platform`): React, Vite, TanStack Router, Tailwind, `@apeii/ui`.
- API (`apps/api`): Hono, zod, better-auth.
- Data: Postgres (Docker Compose) + Drizzle (`@apeii/db`), Qdrant for RAG vectors; all in `infra/`.
- Agent: anvia.dev (`@anvia/core`, OpenAI adapter), configured by `harness.config.ts` and `prompts/system.md`.
- Tracing: Lens (`infra/lens/`, `@apeii/observability`).

## Run, test, lint

Run from the repo root with pnpm.

```sh
pnpm install
pnpm infra:up                    # Postgres + Qdrant in Docker (infra/)
pnpm stack:up                    # the same plus the API and migrations in Docker (needs .env)
pnpm db:up                       # Postgres only
pnpm --filter api dev            # API
pnpm --filter platform dev       # web app
pnpm runner:run                  # run the agent from the CLI
pnpm lens:up                     # Lens tracing (needs infra/lens/.env)
pnpm lint                        # oxlint
pnpm format                      # oxfmt
```

- API tests: `pnpm --filter api test` (vitest, needs Postgres and Qdrant).
- Evals: `pnpm eval` (or `pnpm eval rag`), see `docs/decision/0015-evals.md`. It needs the API's `.env`, Postgres, Qdrant and the model gateway; scores go to Lens when it is configured.
- Database changes: `pnpm --filter @apeii/db db:generate` then `db:migrate`.

## Folder structure

```
apps/api        Hono backend, modules in src/module/:name/{router,schema,service}.ts
apps/platform   web app, pages in src/routes/, features in src/module/:name/
apps/mobile     mobile app, screens in src/routes/
packages/       shared @apeii/* libraries: agents, db, mobile-ui, observability, plugins-client, ui
infra/          Docker Compose: Postgres, Qdrant (docker-compose.yml), Lens (lens/)
plugins/        agent tool plugins, one package per domain: tool definitions and a service contract, no logic; see docs/decision/0011-kinora-plugins.md
prompts/        system prompt (markdown)
tooling/        custom oxlint plugins
docs/           rules, decision, product, plan
```

Coding conventions live in `docs/rules/`, not here. Read the file for the area you change before editing.

## Docs are the source of truth

- Before changing code, read the matching file in `docs/rules/` (`backend.md`, `frontend.md`, `mobile.md`, `packages.md`, `architecture.md`). Follow it.
- Check `docs/decision/` and `docs/product/` before proposing something that may already be decided.
- If code and docs disagree, do not silently pick one. Fix the code, or update the docs in the same change.
- A rule change, a new engineering decision, or a new product decision must be written to `docs/` in the same change. Use the next sequential number `xxxx-meaningfulname.md`. Never edit an accepted decision to reverse it; add a new one and mark the old one superseded.
- Do not duplicate docs content here or in code comments. Link to it.

## Docs index

- [docs/plan/PRD.md](docs/plan/PRD.md): product requirements, scope, tech stack
- [docs/plan/user-stories.md](docs/plan/user-stories.md): stories and acceptance criteria
- [docs/plan/data-model.md](docs/plan/data-model.md): tables and rules
- [docs/plan/screens.md](docs/plan/screens.md): screens and flows
- [docs/plan/design-system.md](docs/plan/design-system.md): mobile design tokens and components (pen.dev reference)
- [docs/plan/build-plan.md](docs/plan/build-plan.md): ordered milestones and tickets
- [docs/rules/](docs/rules/README.md): architecture, backend, frontend, packages
- [docs/decision/](docs/decision/README.md): engineering decisions
- [docs/product/](docs/product/README.md): product decisions

## Build one milestone at a time

Work follows [docs/plan/build-plan.md](docs/plan/build-plan.md).

- Work on one milestone only: the first one that is not done. Do its tickets in order.
- A ticket is done only when its "Done when" check runs and passes. Show the output. Then set its Status in the build plan to `Done`.
- Stop after each milestone and wait for the user to confirm before starting the next one.
- Don't build ahead: no tables, routes, tools or screens for a later milestone, even "while you're there".
- If a ticket is blocked or the plan looks wrong, stop and ask. Don't skip or reorder tickets on your own.

## Don'ts

- Don't add AI features, agent tools, models or prompts beyond what the PRD scopes. Ask first.
- Don't add a package or dependency without asking. Never add one for something a few lines or the standard library can do.
- Don't build anything listed under "We will not build" in the PRD (store release, web dashboard, payments, calendar sync, voice, medical documents, hosted SaaS).
- Don't add an abstraction, config or layer without a second real use.
- Don't add technical-layer folders (`services/`, `utils/`, `controllers/`) at the top of an app.
- Don't import from another app. Packages and plugins never import from apps.
- Don't put agent tools in `apps/*`. They go in `plugins/`; the logic they call stays in the app's module service (see `docs/decision/0011-kinora-plugins.md`).
- Don't use `@apeii/ui` in `apps/mobile`; it stays for the web app. Don't remove it.
- Don't trust external input: validate it with zod at the API boundary.
- Don't query or return data without the `family_id` filter once family data exists. Never leak data across families or into logs.
- Don't edit generated files (`routeTree.gen.ts`).
- Don't add dependencies to the root, except root tooling. Add them to the workspace that uses them.
- Don't use nested ternaries or conditional spreads (see `docs/rules/architecture.md`).
- Don't edit an accepted decision to reverse it. Add a new one.
- Don't commit or push unless asked.

## Before finishing

- `pnpm lint` and `pnpm format` pass.
- Docs touched by the change are updated.
- Append the user's prompt to `PROJECT_PROMPTS.md` when asked to keep it in sync.
