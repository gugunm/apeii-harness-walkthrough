# 0014 MCP server with the official SDK

Status: Accepted

## Context

The PRD (section 05) and build plan ticket 10.2 name `@anvia/mcp` for the Kinora MCP server. `@anvia/mcp` is only an MCP **client**: it connects an Anvia agent to other MCP servers and has no server part. It also needs `@anvia/core` 1.21 or newer (Kinora uses 1.18). The owner chose the official SDK over a hand-written JSON-RPC route.

## Decision

- **`@modelcontextprotocol/sdk` (1.32.2) in `apps/api`.** `McpServer` with `WebStandardStreamableHTTPServerTransport`, mounted on Hono at `/mcp` (outside `/api/*`, so no CORS: MCP clients are not browsers).
- **Stateless.** A new server and transport per request, JSON responses, no MCP session id. Nothing needs to be kept between calls.
- **The tools are the agent's plugin tools.** `module/mcp/router.ts` builds the task and knowledge tools with `createTools(caller, service)` from `@apeii/plugin-task` and `@apeii/plugin-knowledge` and registers them with the plugin's own zod schema and description, so MCP results match the chat agent. The PRD name `search_family_knowledge` maps to the plugin tool `search_knowledge`.
- **Auth.** `Authorization: Bearer <token>`; the API hashes it and looks for an active row in `mcp_tokens` (setting `last_used_at`). A missing, wrong or revoked token gets 401 and no data.
- **Shared data only.** The caller's `memberId` is the token's id, which matches no member, so each service's visibility filter keeps only `shared` rows (data-model, `mcp_tokens`).
- **Connecting Claude Desktop.** Its config file starts local commands only, so a client reaches the HTTP server through the `mcp-remote` bridge with the token as a header. That runs on the user's machine, not in the repo.

## Consequences

- The PRD and build plan now point to this decision instead of `@anvia/mcp`.
- `add_task` over MCP (10.3) needs a real member for `created_by`; it will use the parent who created the token.
- A self-hosted server reachable outside a private network should sit behind HTTPS so the token is not sent in clear text.
