# 0010 — Connectivity from `navigator.onLine`, no network plugin

Status: Accepted

## Context

`screens.md` requires an offline banner and disabled API actions. Detecting connectivity on the mobile app could use `@capacitor/network` (a plugin, per-platform native bridges) or the standard `navigator.onLine` plus the `online`/`offline` events, which exists in browsers and in the Capacitor WebView.

## Decision

`apps/mobile/src/module/api/network.ts` exposes `useOnline()` built on `navigator.onLine` and the `online`/`offline` window events. No dependency is added.

Every screen renders `OfflineBanner` from `@apeii/mobile-ui` inside its `IonContent` (app-level siblings are covered by Ionic's absolutely positioned router outlet), and disables the actions that call the API: sign in, sign up, create family, add member, remove member, and the chat composer.

## Consequences

- Zero dependencies, one hook, and the same code path in the browser and on the device.
- `navigator.onLine` reports the device network, not whether the API answered: a captive portal or a dead API still reads as online. Those cases fall back to each screen's own error state (a failed send shows "Not sent · Retry"), which is acceptable.
- If finer detection is ever needed, `@capacitor/network` can be swapped in behind `useOnline()` without touching screens.
