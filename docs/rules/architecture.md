# Architecture

- pnpm workspace monorepo: `apps/*` are deployables, `packages/*` are shared libraries (`@apeii/*`).
- Apps may depend on packages. Packages never depend on apps.
- Apps do not import from each other.
- Both apps are module-driven: one folder per feature under `src/module/`.
- Keep it pragmatic: no abstraction, config or layer until there is a second real use for it.
- Write a file in `docs/decision/` for any non-obvious engineering choice.
- Lint plugins live in `tooling/` (oxlint JS plugins). `apeii/padding-around-if` requires a blank line above and below every `if` statement; run `pnpm exec oxlint --fix` to apply it.
- Lint also forbids nested ternaries (`no-nested-ternary`) and conditional spreads such as `...(cond && {...})` or `...(cond ? {...} : {})` (`apeii/no-conditional-spread`). Use `if` statements instead.
