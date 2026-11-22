# 0008 — Local LLM through an OpenAI-compatible gateway

Status: Accepted

## Context

The agent runs on `@anvia/openai` with models from `harness.config.ts` (`gpt-5`, `gpt-5-mini`) against api.openai.com, which needs an `OPENAI_API_KEY`. During development we often have no OpenAI key, but we do have access to an OpenAI-compatible gateway (devscale) that serves `glm-5.3-flash` over Chat Completions.

## Decision

`@apeii/agents` supports an OpenAI-compatible endpoint through two optional env vars:

- `OPENAI_BASE_URL` — passed to `@anvia/openai`'s `baseUrl` (e.g. `https://gateway.devscale.id/v1`).
- `OPENAI_DEFAULT_MODEL` — local-dev override of the committed default model from `harness.config.ts`.

Gateway models are declared in `harness.config.ts` with `provider: 'openai'` and `api: 'chat'` (Chat Completions) instead of the default `'responses'` (OpenAI Responses API). `glm-5.3-flash` is the first entry. The committed default stays `gpt-5`; nothing changes when the env vars are unset.

## Consequences

- Local dev can run the agent without an OpenAI account: point `OPENAI_BASE_URL` at any OpenAI-compatible gateway and set `OPENAI_DEFAULT_MODEL` to a configured `api: 'chat'` model.
- Model ids must exist in `harness.config.ts` even when reached through a gateway, so context windows and reasoning-effort support stay explicit.
- Prompts tuned on gpt-5 may behave differently on gateway models; the evals (M11) are the safety net.
