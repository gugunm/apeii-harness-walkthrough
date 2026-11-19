# 0006 Mobile UI components in `@apeii/mobile-ui`

Status: Accepted

## Context

`docs/decision/0004-ionic-react-mobile-ui.md` chose Ionic React for `apps/mobile` and says `@apeii/ui` (shadcn) stays web-only. `Rukun.pen` defines about 30 reusable components (buttons, fields, chat bubbles, sheets, rows, state views). `docs/rules/packages.md` says code used by one app stays in that app.

## Decision

- The mobile components live in `packages/mobile-ui`, published to the workspace as `@apeii/mobile-ui`. This is an explicit exception to "one app, keep it in the app": the owner wants the design-system components kept apart from page code, so `apps/mobile` holds only screens, routing and API calls.
- The package follows `docs/rules/packages.md`: exports from `src/index.ts`, consumed as TypeScript source, no build step, no import from `apps/*`.
- Dependencies: `react`, `react-dom`, `@ionic/react`, `ionicons`. Dev: `typescript`, `@types/react`, `@types/react-dom`. Tailwind was approved but is not used: styles are plain CSS with the design tokens as custom properties (`src/theme.css`, `src/components.css`), so the package needs no consumer build setup.
- Components are presentational. They take props and callbacks, and never call the API, read the router or know about families. `TabBar` must be rendered inside `IonTabs` by the app.
- Tokens come from `docs/plan/design-system.md`. Where `Rukun.pen` and the docs differ (button 52 vs 48, 15 px text, FAB 52 vs 56), the package follows the docs. The list is in `docs/ui-design/handoff-spec.md`, section 9.
- Accessibility findings from `docs/ui-design/accessibility-review.md` are built in: visible focus rule, 48 px hit areas, rem font sizes, `min-height` instead of fixed height, accessible names on icon-only controls, status roles on announcements.
- Fonts (DM Sans, DM Serif Display) are not bundled. `apps/mobile` loads them.

## Consequences

- One place to change the look of the app; screens stay small.
- Two UI packages exist (`@apeii/ui` for web, `@apeii/mobile-ui` for mobile). They share no code.
- Adding a component needs a second real use or an entry in `Rukun.pen`.
- If `apps/mobile` is never built, the package is unused. It is cheap to delete.
