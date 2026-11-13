# Packages (`packages/*`)

- `agents`, `ui`, `observability`, `db`, `plugins-client`, named `@apeii/<name>`.
- Each package exports from `src/index.ts` through the `exports` field. Consumers import only from the package name, never deep paths.
- Packages are consumed as TypeScript source, with no build step.
- A package must not import from `apps/*`.
- Add a dependency to the package that uses it, not to the root.
- Keep packages small; if code is used by only one app, leave it in that app.
