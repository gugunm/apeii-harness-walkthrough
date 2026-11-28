# Engineering decisions

One file per decision, named `xxxx-meaningfulname.md` (`0001-module-driven-structure.md`). Numbers are sequential and never reused. To change a decision, add a new file and mark the old one `Superseded by xxxx`.

- [0007-api-shared-folders.md](0007-api-shared-folders.md): shared HTTP code in `apps/api` lives in `src/middleware/`
- [0008-local-llm-gateway.md](0008-local-llm-gateway.md): OpenAI-compatible gateway for local dev via `OPENAI_BASE_URL` / `OPENAI_DEFAULT_MODEL`
- [0009-oxfmt-tabwidth.md](0009-oxfmt-tabwidth.md): `tabWidth: 2` pinned in `.oxfmtrc.json` so a home `~/.editorconfig` cannot reformat the repo
- [0010-connectivity-navigator-online.md](0010-connectivity-navigator-online.md): offline detection from `navigator.onLine`, no network plugin
- [0011-kinora-plugins.md](0011-kinora-plugins.md): Kinora agent tools live in `plugins/` (contract only), their logic stays in `apps/api`
- [0012-local-embeddings.md](0012-local-embeddings.md): `multilingual-e5-small` via `@huggingface/transformers` in the API, Qdrant over REST, measured cut-off
- [0013-document-intake-choices.md](0013-document-intake-choices.md): approval gate in Postgres (no `@anvia/durable`), photos only, `@capacitor/camera`, uploads on local disk
- [0014-mcp-server-sdk.md](0014-mcp-server-sdk.md): MCP server with `@modelcontextprotocol/sdk` (`@anvia/mcp` is client only), stateless at `/mcp`, plugin tools, shared data only
- [0015-evals.md](0015-evals.md): 35 eval cases in `apps/api/evals/`, real runs on a throwaway family, scoring rules, LLM judge, Lens reporter
- [0016-r2-upload-storage.md](0016-r2-upload-storage.md): optional Cloudflare R2 for uploads (`aws4fetch`), local disk stays the default
- [0017-supabase-postgres.md](0017-supabase-postgres.md): optional Supabase Postgres through `DATABASE_URL`, Data API off, Docker Postgres stays the default
- [0018-qdrant-cloud.md](0018-qdrant-cloud.md): optional Qdrant Cloud through `QDRANT_URL` and `QDRANT_API_KEY`, the Docker container stays the default
- [0019-api-image-ghcr.md](0019-api-image-ghcr.md): API Docker image built by GitHub Actions on push to `main`, published to GitHub Packages (ghcr.io)
- [0020-api-in-docker-compose.md](0020-api-in-docker-compose.md): API and migrations in `infra/docker-compose.yml` (`app` profile, `pnpm stack:up`), own containers, no dev secret in production
- [0021-api-compose-for-coolify.md](0021-api-compose-for-coolify.md): `infra/docker-compose.api.yml` runs only the API and migrations from the published image, for Coolify

Template: Status, Context, Decision, Consequences.
