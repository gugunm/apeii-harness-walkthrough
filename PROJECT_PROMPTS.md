# Project Prompts

1. create me basic pnpm project, use pnpm workspace for creating the monorepo. no apps/packages for now
2. setup boilerplate for:
   - apps/api - using hono, zod, zValidator
   - apps/platform - using react, vite, tanstack router(filebase), tailwindcss

   do as simple as possible

   note: write my prompts in single file named "PROJECT_PROMPTS.md" and save in root folder.

3. next, setup pnpm packages as following:

   - packages/agents
   - packages/ui
   - packages/observability
   - packages/db

   all is boilerplate, setup as simple as possible.

4. next, setup oxlint and oxfmt in the root.
   add those json config in the root.

   add couple of scripts:

   - pnpm lint
   - pnpm format

   do as standard as possible

5. next, please create me docs/

   - docs/decision/xxxx-meaningfulname.md
   - docs/product/xxxx-meaningfulname.md
   - docs/rules/{frontend, backend, packages, architecture, ...}.md

   decision is for engineering decision.
   product is for product decision.
   rules is the constraint and guide how to work with this codebase.

   here is what i want:

   API:
   use module-driven.
   ie, src/module/:module-name/

   - router.ts
   - schema.ts
   - service.ts

   Frontend:
   use module-driven.
   ie, src/module/:module-name/

   - components/ for reusable components only
   - hooks/ for reusable hooks only
   - types.ts
   - for Pages/route, should be written in the routes/

   keep everything pragmatic and dead simple.

6. next, create me AGENTS.md,
   this file should be more about constraint instead of information architecture. Tell how to work with docs.
7. Next, please setup me drizzle orm + postgres for @packages/db/ and create me docker-compose.yml for postgres instance. do not use standard port for it.

   setup as simple as possible. make sure its usable.

8. please setup shadcn, install all components and hooks in @../ui/ make sure its excluded from formater/linter.
9. please setup me better-auth and wiring up @apps/api/ and @apps/platform/ using our @packages/db/

   For now, we save name, email, and password for registering.
   For login, use email and password.

   Please create routes for /signin and /signup in frontend
   use @packages/ui/

   implement as simple as possible.
   out of scope.

   - email verification
   - forgot password
