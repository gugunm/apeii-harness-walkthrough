# 0002 Harness config, prompt file and plugins

Status: Accepted

## Context

Prompt, available models and extra tools were hard-coded in `packages/agents`. We want to change them without touching agent code.

## Decision

- `harness.config.ts` at the repo root is the single config. It declares the markdown `prompt` path, the `plugins` folder and the `models` (default + available, with provider, context window, token limits, reasoning efforts). `packages/agents/src/config.ts` validates it with zod and `runAgent` reads it.
- The system prompt is a markdown file (`prompts/system.md`). It replaces `instruction.ts`.
- A plugin is a folder `plugins/<name>/` with `manifest.json` (`name`, `version`, `description`, `entry`) and an entry module that exports `tools`. `packages/plugins-client` loads them and re-exports `createTool` and `z` for plugin authors.
- `runAgent` is async because it loads the config once per process.

## Consequences

- Only the `openai` provider is supported for now.
- Plugins run in-process with full trust; there is no sandbox or per-plugin enable flag yet.
- Plugin entries are TypeScript, so the process must run through `tsx` (or a bundler).
