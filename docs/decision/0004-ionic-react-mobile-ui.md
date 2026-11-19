# 0004 Ionic React for the mobile UI

Status: Accepted

## Context

`docs/decision/0003-capacitor-mobile-app.md` chose Capacitor for `apps/mobile`. The web UI kit `@apeii/ui` (shadcn, Radix, Base UI) is built for desktop web: no native-style navigation, transitions or back gesture, and touch targets and safe areas are left to us.

## Decision

- `apps/mobile` uses **Ionic React** (`@ionic/react`) for components, with Ionicons for icons.
- Routing uses React Router through `@ionic/react-router` (`IonRouterOutlet`), because Ionic page transitions and the back gesture depend on it. TanStack Router is not used in the mobile app.
- Styling uses Ionic theme variables. Tailwind 4 may be used for small layout utilities only.
- `@apeii/ui` is **not** used by the mobile app. It stays in the repo for the web app (`apps/platform`) and later web work. Do not remove it.
- Auth: cookies are unreliable cross-origin in a Capacitor WebView (`capacitor://localhost`, `https://localhost`), so the mobile app uses better-auth with a bearer token kept in Capacitor Preferences, plus CORS on the API. This needs the API to enable the better-auth bearer plugin.

## Consequences

- Native look and feel for 4 screens with little custom work.
- `apps/mobile` differs from `docs/rules/frontend.md` (router, UI kit). Add `docs/rules/mobile.md` when `apps/mobile` is scaffolded and keep `frontend.md` for `apps/platform`.
- No UI code is shared between mobile and web; only API contracts and types are.
- Ionic adds its own CSS and bundle size; acceptable for this app.
