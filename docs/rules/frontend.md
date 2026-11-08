# Frontend (`apps/platform`)

Stack: React, Vite, TanStack Router (file-based), Tailwind.

## Layout

```
src/routes/                  # pages and routes live here only
src/module/:module-name/
  components/                # reusable components only
  hooks/                     # reusable hooks only
  types.ts
```

## Rules

- Pages are route files in `src/routes/`. Do not put pages in modules.
- Put a component or hook in a module only if it is reused. Single-use code stays in the route file.
- Do not edit `src/routeTree.gen.ts`; it is generated.
- Style with Tailwind classes. No separate CSS files beyond `index.css`.
- Generic, cross-module UI belongs in `packages/ui`, not in a module.

## Auth

`module/auth/client.ts` is the better-auth client. Vite proxies `/api` to the API on port 3000, so the client uses same-origin requests. Routes: `/signin`, `/signup`.
