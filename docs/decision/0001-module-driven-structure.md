# 0001 Module-driven structure

Status: Accepted

## Context

We want a layout that stays simple as features grow and makes it obvious where code goes.

## Decision

Both `apps/api` and `apps/platform` group code by feature module under `src/module/:module-name/`, not by technical layer. See `docs/rules/backend.md` and `docs/rules/frontend.md` for the exact layout.

## Consequences

- Everything for a feature lives in one folder.
- Cross-module imports must be deliberate and go through the other module's public files.
