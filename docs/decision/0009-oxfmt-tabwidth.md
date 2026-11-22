# 0009 — Pin oxfmt tabWidth to 2

Status: Accepted

## Context

oxfmt reads `.editorconfig` from parent directories when a repo has none. This machine's `~/.editorconfig` says `indent_size = 4`, so a `pnpm format` run reformatted the whole repo from 2-space to 4-space indentation — the output would differ per developer.

## Decision

`.oxfmtrc.json` sets `"tabWidth": 2`, which overrides `.editorconfig.indent_size` per oxfmt's configuration schema. The repo is 2-space indented on every machine.

## Consequences

- `pnpm format` is deterministic regardless of any developer's home-directory `.editorconfig`.
- A repo-level `.editorconfig` would align editors too, but is not needed for the formatter; add one only if editor drift becomes a problem.
