# 0011 Kinora agent tools live in `plugins/`; their logic stays in the API

Status: Accepted

## Context

The Kinora tools (bills, expenses, events, tasks, reminders) were written in `apps/api/src/module/*/tools.ts` and called the API's service functions. That locks the tools to the API: another app (the web app, the MCP server of M10, a CLI) could not load them. [0002](0002-harness-config.md) already reserves `plugins/` for agent tools, but its loader only accepted a fixed `tools` array, so a tool could not know the caller's family or reach any logic.

The business logic (queries, visibility, reminders) belongs to the app that owns the data, so it stays in `apps/api`.

## Decision

- Each domain has a plugin folder `plugins/<name>/` (`bill`, `expense`, `event`, `task`, `reminder`, `knowledge`) and a pnpm workspace package `@apeii/plugin-<name>`. It holds the tool definitions (`tools.ts`: name, description, input schema), the zod input schemas (`schema.ts`) and a `contract.ts` that declares the service the tools call, for example `BillService`. A plugin has no logic and no database access; it depends only on `@apeii/plugins-client` and `zod`, and never imports from `apps/*`.
- An entry module exports `createTools(caller, service)`: `caller` is `{ familyId, memberId }` and `service` implements the plugin's contract. The host passes both: `runAgent({ caller, services })`, where `services` maps a plugin name to its implementation. With no caller, such a plugin contributes no tools. A plugin may still export a plain `tools` array.
- `apps/api` implements the contracts with its own services (`src/module/<name>/service.ts`) and passes them in `module/chat/service.ts`, checked with `satisfies <Name>Service`. The REST routers use the same services and import the zod schemas from the plugin, so input rules exist once. The reminder scheduler and push stay in the API.
- Another app uses the same tools by loading `plugins/` and passing its own implementation of each contract.
- `packages/agents/src/tools` keeps the core tools (web search). `plugins/example` stays as the minimal example.

## Consequences

- A contract result type is deliberately loose (`unknown` payloads, only the fields a tool branches on), so the API's richer types stay in the API.
- Changing a contract (adding a tool or an argument) means changing the plugin and every host that implements it; the compiler reports the hosts.
- New agent tools go into a plugin, never into `apps/api`; their logic goes into the app's module service.
- Plugins run in-process with full trust (as in 0002).
