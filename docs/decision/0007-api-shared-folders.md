# 0007 Shared folders in the API

Status: Accepted

## Context

`docs/decision/0001-module-driven-structure.md` groups `apps/api` by feature under `src/module/:name/`. CORS and, next, the family guard are HTTP concerns used by more than one module. Putting them inside one feature module hides that.

## Decision

Feature code stays in `src/module/:name/`. That decision is unchanged.

Shared HTTP code that two or more modules use lives in `src/middleware/`. Do not add `core/`, `utils/`, or `services/` until a second real use exists. Each module keeps its tests in `router.test.ts` next to its router.

## Consequences

- A feature is still one folder.
- `src/app.ts` only creates the app and mounts middleware and module routers.
- `docs/rules/backend.md` is the layout to follow.
