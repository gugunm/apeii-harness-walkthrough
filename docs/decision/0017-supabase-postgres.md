# 0017 Optional Supabase Postgres

Status: Accepted

## Context

Postgres runs in Docker Compose by default. The owner wants to be able to use a managed database on Supabase.

## Decision

- **Opt-in through `DATABASE_URL`.** Unset or empty means the Docker Postgres in `infra/`. No Supabase SDK and no code path of its own: Supabase is used as plain Postgres, with Drizzle and better-auth unchanged.
- **Session pooler, port 5432, `sslmode=require`.** The direct host is IPv6 only. The transaction pooler (6543) does not support the prepared statements `postgres` uses by default.
- **The Data API must be off.** Supabase serves the `public` schema over HTTP to anyone holding the project's anon key, and our migrations create tables without row-level security. Family scoping is done by the API only.
- **The `db:*` scripts read the root `.env`**, like the API, so migrations run against the same database. A variable set in the shell wins.

## Consequences

- With Supabase, family data leaves the server the family controls, against the default promise in the [PRD](../plan/PRD.md). Turning it on is the owner's choice.
- Existing local data is not copied.
- API tests run without `.env` and keep using the local database. `pnpm eval` loads `.env`, so it writes its throwaway families to the configured database.
