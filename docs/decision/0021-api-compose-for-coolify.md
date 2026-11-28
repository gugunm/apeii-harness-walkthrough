# 0021 API compose file for Coolify

Status: Accepted

## Context

[0019](0019-api-image-ghcr.md) publishes the API image for a server such as one with Coolify. [0020](0020-api-in-docker-compose.md) runs the whole stack locally, with its own Postgres and Qdrant and a root `.env`, which does not fit Coolify.

## Decision

- **`infra/docker-compose.api.yml`** runs only the API and its one-shot `migrate` service, from the published image `ghcr.io/gugunm/apeii-harness-walkthrough/api:latest`. Nothing is built on the server.
- **Postgres and Qdrant run elsewhere**, for example Supabase ([0017](0017-supabase-postgres.md)) and Qdrant Cloud ([0018](0018-qdrant-cloud.md)).
- **Configuration is set in Coolify.** Every variable is listed in the compose file: `${VAR:?}` is required, `${VAR:-}` is optional. There is no `env_file`.
- **Uploads** go to the `uploads` volume, or to R2 when its variables are set ([0016](0016-r2-upload-storage.md)).
- **Deploys come from the image workflow.** Coolify's Auto Deploy is off. After the image is pushed, `.github/workflows/api-image.yml` calls the resource's deploy webhook with a Coolify API token (secrets `COOLIFY_WEBHOOK` and `COOLIFY_TOKEN` of the GitHub environment `coolify-deploy`), so Coolify never deploys before the new image exists.
- **No published port.** The API only `expose`s 3000; Coolify's proxy routes the domain set on the `api` service.

## Consequences

- Push notifications need the Firebase key as a file. The compose file declares it as a Coolify file mount at `/run/secrets/firebase.json` (Coolify's `content` key, so plain `docker compose` cannot run this file): paste the key in Persistent storage > Files and set `FIREBASE_SERVICE_ACCOUNT_PATH=/run/secrets/firebase.json`. Without it, reminders are only logged. The key never goes into git.
- The image is private for a private repo: add GHCR credentials in Coolify, or make the package public.
- A fork must change the image name.
