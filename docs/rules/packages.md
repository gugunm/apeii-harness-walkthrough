# Packages (`packages/*`)

- `agents`, `ui`, `mobile-ui`, `observability`, `db`, `plugins-client`, named `@apeii/<name>`.
- Each package exports from `src/index.ts` through the `exports` field. Consumers import only from the package name, never deep paths. Exception: `@apeii/ui` exposes its component folders, and `@apeii/mobile-ui` also exports `./theme.css`.
- Packages are consumed as TypeScript source, with no build step.
- A package must not import from `apps/*`.
- Add a dependency to the package that uses it, not to the root.
- `@apeii/agents` also holds the LLM steps of the Document Intake workflow (`src/intake.ts`: read, classify, extract, and the proposal schema); `src/model.ts` builds the chat model both the agent and the workflow use. The fixed steps and the pipeline itself live in `apps/api/src/module/document`. In a proposal item a task's or bill's last day is `deadline` and `date` is an event's day or an expense's purchase day; the screens read a bill's day as `date ?? deadline`, so older proposals still show. It also re-exports the `@anvia/core` eval API (`runEvalSuite`, `llmJudge`, `EvalOutcome`) for `pnpm eval`.
- Keep packages small; if code is used by only one app, leave it in that app. Exception: `@apeii/mobile-ui` (see `docs/decision/0006-mobile-ui-package.md`).

# Plugins (`plugins/*`)

- One folder per domain, a workspace package named `@apeii/plugin-<name>` with `manifest.json`, `index.ts`, `schema.ts` (zod input schemas), `contract.ts` (the service type the host implements) and `tools.ts` (`createTools(caller, service)`). See `docs/decision/0011-kinora-plugins.md`.
- A plugin holds no logic and no data access, and never imports from `apps/*`. It depends on `@apeii/plugins-client` and `zod` only.
- Tools take their family and member from `caller`, never from model input. Apps import a plugin's schemas and contract types through its package name.
