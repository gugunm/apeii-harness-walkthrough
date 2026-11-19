# 0001 Logo and app icon

Status: Accepted

## Problem

`docs/plan/design-system.md` left the logo and app icon undecided ("later"). The mobile app needs a logo for the sign-in screen and an icon for the iOS and Android stores.

## Decision

- The logo is a mark of five dots and a smile, with the wordmark "Rukun" set in DM Serif Display. The dots are five family members, kept separate on purpose, arranged so they read as one smiling face. Colors come from the app tokens: `brand`, `warning`, `success` and `primary` for the dots, `primary` for the smile.
- Three tile variants are approved: dark (`text` background), coral (`primary` background, white mark), and light (`surface` background, colored mark). They are drawn on the "Brand Logo" frame in `Rukun.pen`.
- The coral variant is the app icon. The light variant is used on the sign-in screen.
- Exported files live in `docs/ui-design/logo/`: SVG tiles, a transparent mark, and PNG app icons (iOS 1024 without alpha, Android adaptive foreground 432, store and device sizes).
- The mark is not recolored outside these variants. Clear space around it is one dot diameter.

## Out of scope

- Illustrations for empty states.
- Splash screen and motion.
- Marketing material.
