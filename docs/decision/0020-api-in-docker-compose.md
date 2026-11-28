# 0020 API in Docker Compose

Status: Accepted

## Context

M12.1 asks for the API in Docker Compose next to Postgres, Qdrant and Lens, so a clean clone runs by following the README. [0019](0019-api-image-ghcr.md) already builds the image from `apps/api/Dockerfile`.

## Decision

- **Same compose file, `app` profile.** `infra/docker-compose.yml` gets `api` and a one-shot `migrate` service (`drizzle-kit migrate`, then the API starts). Both are in the `app` profile, so `pnpm infra:up` still starts only Postgres and Qdrant for local development, and `pnpm stack:up` starts everything. Lens keeps its own compose in `infra/lens/` and stays optional.
- **The stack uses its own containers.** The API gets the root `.env`, but `DATABASE_URL`, `QDRANT_URL`, `QDRANT_API_KEY` and `UPLOAD_DIR` are set by the compose file. Cloud services ([0016](0016-r2-upload-storage.md) to [0018](0018-qdrant-cloud.md)) are for running the image elsewhere; R2 still applies when its variables are set. Uploads live in the `uploads` volume.
- **The image** runs as the `node` user, installs the API, its packages and the repo root (plugins resolve `@apeii/plugins-client` from it), and downloads the embedding model at build time ([0012](0012-local-embeddings.md)).
- **Secrets stay out of the image.** `.dockerignore` drops every `.env` file. The Firebase key is mounted read-only from `FIREBASE_SERVICE_ACCOUNT_PATH` when it is set.
- **No dev secret in production.** The image sets `NODE_ENV=production`, and the API refuses to start there without `BETTER_AUTH_SECRET`.
- **Empty means unset.** `.env.example` ships empty values, so every environment default in the API, `@apeii/agents` and `@apeii/observability` treats an empty string as unset.

## Consequences

- `localhost` inside the container is the container. A Lens on the same machine is reached as `host.docker.internal`.
- Running the stack and `pnpm --filter api dev` at the same time clashes on port 3000.
- The image is large (about 1.6 GB): dev dependencies and the model ship in it.
