# Backend (`apps/api`)

Stack: Hono, zod, `@hono/zod-validator`.

## Layout

```
src/module/:module-name/
  router.ts    # Hono routes, validation with zValidator, no business logic
  schema.ts    # zod schemas and inferred types
  service.ts   # business logic, no Hono imports
```

## Rules

- `router.ts` parses input with `zValidator` using schemas from `schema.ts`, calls `service.ts`, returns the response.
- `service.ts` never touches the Hono context (`c`). It takes plain values and returns plain values.
- Export one Hono instance per module router and mount it in `src/index.ts`.
- Validate all external input (json, query, params) with zod.
- Only add files beyond these three when a module truly needs them.

## Auth

`module/auth` wraps better-auth (email + password). `service.ts` holds the `auth` instance and `router.ts` mounts its handler at `/api/auth/*`; there is no `schema.ts` because better-auth validates its own input. Auth tables live in `packages/db`. Env: `BETTER_AUTH_SECRET` (set it outside dev), `BETTER_AUTH_URL`, `PLATFORM_URL`.
