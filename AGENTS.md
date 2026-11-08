# AGENTS.md

Constraints for anyone (human or AI) changing this codebase.

## Docs are the source of truth

- Before changing code, read the matching file in `docs/rules/` (`backend.md`, `frontend.md`, `packages.md`, `architecture.md`). Follow it.
- Check `docs/decision/` and `docs/product/` before proposing something that may already be decided.
- If code and docs disagree, do not silently pick one. Fix the code, or update the docs in the same change.
- A rule change, a new engineering decision, or a new product decision must be written to `docs/` in the same change. Use the next sequential number `xxxx-meaningfulname.md`. Never edit an accepted decision to reverse it; add a new one and mark the old one superseded.
- Do not duplicate docs content here or in code comments. Link to it.

## Constraints

- Keep it pragmatic and dead simple. No abstraction, config, or layer without a second real use.
- Follow the module-driven layout. Do not add technical-layer folders (`services/`, `utils/`, `controllers/`) at the top of an app.
- Apps never import from other apps. Packages never import from apps.
- Validate all external input with zod at the API boundary.
- Do not edit generated files (`routeTree.gen.ts`).
- Add dependencies to the workspace that uses them, not the root, except root tooling.
- Do not add a dependency for something a few lines or the standard library can do.

## Before finishing

- `pnpm lint` and `pnpm format` pass.
- Docs touched by the change are updated.
- Append the user's prompt to `PROJECT_PROMPTS.md` when asked to keep it in sync.
