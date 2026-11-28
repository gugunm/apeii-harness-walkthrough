# 0019 API image on GitHub Packages

Status: Accepted

## Context

The API should be deployable as a container (for example on a VPS with Coolify) without building it on the server.

## Decision

- **`apps/api/Dockerfile`**, built from the repo root. The image keeps the monorepo layout because the API loads `harness.config.ts`, `prompts/` and `plugins/` from the root, and runs the TypeScript source with `tsx`, as in dev. No separate build step.
- **`.github/workflows/api-image.yml`** builds the image on every push to `main` and pushes it to `ghcr.io/<owner>/<repo>/api`, tagged `latest` and `sha-<commit>`. It uses the workflow's `GITHUB_TOKEN`, so no extra secret.

## Consequences

- Dev dependencies (`tsx`) ship in the image; it is larger than a compiled build.
- Configuration comes only from the environment at run time; `.env` files are not copied into the image.
- Uploads default to `/data/uploads`, so mount a volume there or use R2 ([0016](0016-r2-upload-storage.md)).
- The package is private by default for a private repo; make it public in the GitHub package settings to pull without logging in.
