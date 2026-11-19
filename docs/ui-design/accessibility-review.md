# Accessibility audit: Kinora mobile design

**Standard:** WCAG 2.1 AA, with WCAG 2.2 differences noted | **Date:** 2026-11-19 | **Source:** `Rukun.pen` (21 screens and state frames), [design-system.md](../plan/design-system.md), [screens.md](../plan/screens.md)

## What WCAG AA is

WCAG is the W3C's Web Content Accessibility Guidelines. Conformance has three levels: A (minimum), AA (the usual legal and policy target), AAA (strictest). AA means passing every A and AA success criterion. Kinora is a Capacitor app that renders web content, so WCAG applies directly. Mobile screen readers (TalkBack, VoiceOver) read the same accessibility tree.

## Method and limits

- **Automated, on the design file:** every text node (291) and icon (181) across the 21 frames was checked for contrast against its nearest opaque background, with component instances expanded. Text under 12 px and controls under 44 px were listed. All 17 color tokens were paired and the ratios computed (relative luminance formula, WCAG 2.x).
- **Read, not run:** keyboard behavior, screen reader output and focus order come from the docs and the Ionic components chosen. None of it was tested, because `apps/mobile` does not exist yet.
- **Not covered:** states that are not drawn (pressed, focus, disabled), text scaling, real devices. Re-run this review against the built app with TalkBack and VoiceOver before release.

## Summary

**Issues found:** 13 | **Critical:** 0 | **Major:** 7 | **Minor:** 6

No critical blockers in the design as drawn. Every text and icon pairing passes AA. The color token set was built for AA and it holds. The risks are in what is not yet specified: focus and other states, gesture alternatives, accessible names, text scaling and announcements. All of them are cheap to fix now and costly after the screens are built.

## Findings

### Perceivable

| #    | Issue                                                                                                                                                                                                                                                                                                                                                                                                            | WCAG criterion                               | Severity | Recommendation                                                                                                                                   |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| F-01 | Tab bar labels are 11 px in all 12 frames that show the tab bar (T1, T1 empty, T2, T3, T4, D1, D2, S4 to S8). The token `type/caption` is 12 px. Contrast is fine (5.7:1). WCAG has no minimum size, but this is the smallest text in the app.                                                                                                                                                                   | 1.4.4 Resize Text (support), own token       | Minor    | Set tab labels to `type/caption` 12 px, icons 24. Fix once in the `TabBar` component.                                                            |
| F-07 | The design fixes heights (tab bar 72, toolbar 56, composer 64, chips 32, segment 40). With Android font scale or Dynamic Type at 200% the text will clip or collide unless the layout can grow.                                                                                                                                                                                                                  | 1.4.4 Resize Text, 1.4.10 Reflow             | Major    | Use `min-height`, not `height`, on rows, chips, toolbar, composer and tab bar. Size fonts in `rem`. Test at 200% on a 360 px wide device.        |
| F-10 | Selected segment (Tasks, Bills, Events) is a white pill on a `primary-tint` container (about 1.2:1 between them) with the label changing from `text-muted` to `primary-text`. Both labels are weight 600, so the selected state is carried by fill and color only. The set filter chip ("Open") drops its border and relies on the same tint fill, but it keeps its text. The step checklist adds an icon, good. | 1.4.1 Use of Color, 1.4.11 Non-text Contrast | Minor    | Add a second cue to the selected segment: a check icon, heavier label or underline. Keep `aria-selected` on the segment button.                  |
| F-13 | `brand` `#F2704E` is 2.92:1 on white and 2.77:1 on `background`. That fails 3:1 for any meaningful graphic or text. Today it only appears in the logo dots (logos are exempt) and the Undo action on the dark toast (5.65:1, passes).                                                                                                                                                                            | 1.4.3, 1.4.11                                | Minor    | Keep the rule in design-system.md: `brand` is never text, border, icon, focus ring or tab indicator on a light surface. Use `primary` for those. |

Passing, for the record:

- **1.4.1:** status is never color alone. Badges and swipe actions have text labels. Task check has a check mark shape.
- **1.4.11:** input borders `outline` are 3.28:1 on `background` and 3.45:1 on white. `primary` on white is 4.73:1.
- **1.4.3:** body, muted, link, badge, button and toast text all pass (table below). Divider (1.2:1) and skeletons are decorative and exempt.
- **1.3.4 Orientation:** nothing in the design requires one orientation. Do not lock it in Capacitor.

### Operable

| #    | Issue                                                                                                                                                                                                                                                                               | WCAG criterion                                                     | Severity                             | Recommendation                                                                                                                                                           |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F-02 | Only loading, offline and error frames exist. There is no focus-visible, pressed or disabled state for buttons, chips, tabs, rows, or the composer. Only the input has a focus rule (2 px `primary`). External keyboard, switch access and TalkBack focus need a visible indicator. | 2.4.7 Focus Visible, 1.4.11 (2.2: 2.4.11)                          | Major                                | Add a focus-visible rule: 2 px `primary` outline, 2 px offset, on every interactive element (4.49:1 on `background`, 4.73:1 on white). Draw pressed and disabled states. |
| F-03 | Controls below the project's own 48 px touch token: filter chip 32 high, segment 40 high, composer attach and send icons 24 × 24 with no larger hit area, citation row (16 px icon, 12 px text). Tab buttons (86 × 47) and the FAB (52) pass 44.                                    | 2.5.5 Target Size (AAA in 2.1; 2.5.8 in 2.2 AA needs 24, all pass) | Major (against the project standard) | Keep the visual size, extend the hit area to 48 with padding or a pseudo-element. Composer icons become 48 × 48 icon buttons.                                            |
| F-04 | Remove a member exists only as a swipe on a row in T4. Mark paid has a button alternative (D1), Remove does not. Path-based gestures need a single-pointer alternative.                                                                                                             | 2.5.1 Pointer Gestures, 2.1.1 Keyboard                             | Major                                | Add a visible path: tap the member row, open a detail or action sheet with **Remove**. Same for any other swipe action added later.                                      |
| F-05 | Pull to refresh is the only refresh on lists.                                                                                                                                                                                                                                       | 2.5.1 Pointer Gestures                                             | Minor                                | Add a non-gesture refresh: Retry in error states already exists. For the normal state add a refresh action in the toolbar or an overflow menu.                           |
| F-09 | The undo toast after completing a task lasts 5 s. People using a screen reader, switch access or with motor or cognitive difficulties often need longer. Completion is also reversible through the **Done** filter, so the toast is not the only path.                              | 2.2.1 Timing Adjustable                                            | Minor                                | Keep the toast until dismissed or at least 10 s when a screen reader is on. Make **Undo** reachable by focus. Keep the Done filter path.                                 |

Passing: the back path exists for pushed pages (arrow plus Android back), modals close with **Cancel**, sheets close with the scrim and back button, no keyboard trap is designed, no content flashes.

### Understandable

| #    | Issue                                                                                                                                                                                                                                                             | WCAG criterion                                                                   | Severity | Recommendation                                                                                                                                                                                        |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F-11 | Forms need machine-readable purpose and error wiring. Not specified: `autocomplete` on email, name, password. Error text under fields is visual only until associated with its input. The A2 password rule (8+ characters) must be visible before the user fails. | 1.3.5 Identify Input Purpose, 3.3.1 Error Identification, 3.3.3 Error Suggestion | Major    | Set `autocomplete` (`email`, `name`, `current-password`, `new-password`). Use `IonInput errorText` or `aria-describedby` and `aria-invalid`. Show the password hint always. Allow paste (2.2: 3.3.8). |
| F-12 | Language and structure are not stated. UI is English, data and agent text can be Indonesian. Serif page titles must be real headings, not styled text. Each screen needs a title.                                                                                 | 3.1.1 Language of Page, 3.1.2 Language of Parts, 1.3.1, 2.4.2                    | Minor    | `lang="en"` on the document, `lang="id"` on known Indonesian content. `IonTitle` per page (heading level 1), section headers as headings (level 2).                                                   |

Passing: every input has a visible label above it (A1, A2, M1, M2). Placeholders are not used as the only instruction except in the composer (see F-06).

### Robust

| #    | Issue                                                                                                                                                                                                                                                                  | WCAG criterion                                        | Severity | Recommendation                                                                                                                                                                 |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F-06 | Icon-only and placeholder-only controls have no visible name: attach, send, back, delete (D2), FAB, task check, chips with a chevron, the composer input ("Type a message" is a placeholder), swipe actions. Without an accessible name a screen reader says "button". | 4.1.2 Name, Role, Value, 3.3.2 Labels or Instructions | Major    | Give each a name and state, see the screen reader table. Composer input: `aria-label="Message"`. Disabled-looking send: use `aria-disabled` and keep it focusable or hide it.  |
| F-08 | Dynamic changes are visual only: typing indicator, upload progress, processing steps, toast, offline banner, inline errors, new agent reply. A screen reader user gets no announcement.                                                                                | 4.1.3 Status Messages                                 | Major    | `role="status"` (polite) for typing, progress, step changes, toast and offline banner. `role="alert"` for errors. Progress bar gets `role="progressbar"` with `aria-valuenow`. |

## Color contrast check

Ratios computed with the WCAG relative luminance formula. "Required" is 4.5:1 for text, 3:1 for UI components and large text.

| Element                          | Foreground | Background | Ratio | Required | Pass?                             |
| -------------------------------- | ---------- | ---------- | ----- | -------- | --------------------------------- |
| Body text                        | `#1F1F1F`  | `#FFF8F3`  | 15.68 | 4.5      | ✅                                |
| Body text on cards               | `#1F1F1F`  | `#FFFFFF`  | 16.48 | 4.5      | ✅                                |
| Muted text, timestamps           | `#666666`  | `#FFF8F3`  | 5.46  | 4.5      | ✅                                |
| Muted text on white (tab labels) | `#666666`  | `#FFFFFF`  | 5.74  | 4.5      | ✅                                |
| Muted on tint (prompts)          | `#666666`  | `#FDE7DF`  | 4.83  | 4.5      | ✅                                |
| Button and user bubble text      | `#FFFFFF`  | `#C44D2B`  | 4.73  | 4.5      | ✅                                |
| Link and coral text              | `#A63E20`  | `#FFF8F3`  | 6.00  | 4.5      | ✅                                |
| Link on white                    | `#A63E20`  | `#FFFFFF`  | 6.30  | 4.5      | ✅                                |
| Selected chip and segment        | `#A63E20`  | `#FDE7DF`  | 5.30  | 4.5      | ✅                                |
| Success badge                    | `#1E6B34`  | `#E6F4EA`  | 5.76  | 4.5      | ✅                                |
| Warning badge, offline banner    | `#8A5300`  | `#FFF1D6`  | 5.67  | 4.5      | ✅                                |
| Danger badge, inline error       | `#B3261E`  | `#FDE4E1`  | 5.40  | 4.5      | ✅                                |
| Danger text on white             | `#B3261E`  | `#FFFFFF`  | 6.54  | 4.5      | ✅                                |
| Danger text on page              | `#B3261E`  | `#FFF8F3`  | 6.22  | 4.5      | ✅                                |
| White on danger button           | `#FFFFFF`  | `#B3261E`  | 6.54  | 4.5      | ✅                                |
| White on success (done check)    | `#FFFFFF`  | `#1E6B34`  | 6.55  | 4.5      | ✅                                |
| Toast text                       | `#FFFFFF`  | `#1F1F1F`  | 16.48 | 4.5      | ✅                                |
| Toast action Undo                | `#F2704E`  | `#1F1F1F`  | 5.65  | 4.5      | ✅                                |
| Input border                     | `#8A8A8A`  | `#FFF8F3`  | 3.28  | 3        | ✅                                |
| Input border on white            | `#8A8A8A`  | `#FFFFFF`  | 3.45  | 3        | ✅                                |
| Focus ring and send icon         | `#C44D2B`  | `#FFF8F3`  | 4.49  | 3        | ✅                                |
| Progress fill on track           | `#C44D2B`  | `#EDE3DC`  | 3.74  | 3        | ✅                                |
| Brand as text on white           | `#F2704E`  | `#FFFFFF`  | 2.92  | 4.5      | ❌ Not allowed as text (see F-13) |
| Brand as graphic on page         | `#F2704E`  | `#FFF8F3`  | 2.77  | 3        | ❌ Logo only (exempt)             |
| Divider on page                  | `#EDE3DC`  | `#FFF8F3`  | 1.20  | n/a      | Decorative, exempt                |

Design-file scan: 291 text nodes and 181 icons, 0 below threshold. The one text finding is size, not contrast (F-01).

## Keyboard and switch navigation

Applies to external keyboard, switch access and TalkBack or VoiceOver focus traversal. Order must follow reading order: top to bottom, left to right.

| Element                        | Tab order                          | Enter / Space                               | Escape / back                                                  | Arrow keys                    |
| ------------------------------ | ---------------------------------- | ------------------------------------------- | -------------------------------------------------------------- | ----------------------------- |
| Toolbar back arrow             | First on pushed pages              | Go back                                     | n/a                                                            | n/a                           |
| Filter chip                    | After segment                      | Open picker sheet                           | Close sheet, focus returns to chip                             | n/a                           |
| Segment (Tasks, Bills, Events) | One stop, arrows move inside       | Select                                      | n/a                                                            | Left and right change segment |
| Task check                     | Per row, before the row text link  | Toggle complete, announce result            | n/a                                                            | n/a                           |
| List row                       | Per row                            | Open D1 or D2                               | n/a                                                            | Up and down move by row       |
| Chat messages                  | Reading order, oldest to newest    | Citation or proposal card opens D2          | n/a                                                            | n/a                           |
| Composer input                 | After messages                     | Send with the send button, newline in field | Dismiss keyboard                                               | n/a                           |
| Attach, Send                   | Before and after the input         | Open S1, send message                       | n/a                                                            | n/a                           |
| Tab bar                        | Last                               | Switch tab                                  | n/a                                                            | Left and right move tabs      |
| FAB                            | After the list, before the tab bar | Open S1                                     | n/a                                                            | n/a                           |
| Modal (M1 to M3)               | Focus moves in, stays inside       | Approve, Save, Create                       | **Cancel** and Android back close, focus returns to the opener | n/a                           |
| Bottom sheet                   | Focus moves to the sheet           | Choose a row                                | Back and scrim close, focus returns                            | Up and down move by row       |
| Toast                          | Reachable, not focus-stealing      | Undo                                        | Dismiss                                                        | n/a                           |

## Screen reader

Target: TalkBack (Android) and VoiceOver (iOS). Names proposed; wording can change but each control needs one.

| Element                    | Should be announced as                                           | Issue today                                                           |
| -------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| Logo on A1                 | "Kinora" (image), or hidden when the wordmark is next to it      | Not specified. Do not read both.                                      |
| Page title (serif)         | "Chat, heading level 1"                                          | Must be a real heading (F-12)                                         |
| Section header ("Overdue") | "Overdue, heading level 2"                                       | Same                                                                  |
| Tab                        | "Agenda, tab, 2 of 4, selected"                                  | `IonTabButton` gives this if labels are kept (F-01)                   |
| Attach button              | "Attach file or photo, button"                                   | Icon only (F-06)                                                      |
| Send button                | "Send message, button" (dimmed when empty)                       | Icon only, color changes to show empty (F-06)                         |
| Composer input             | "Message, text field"                                            | Placeholder only (F-06)                                               |
| User bubble                | "You: remind Dika to take out the trash, 14:02"                  | Sender not identified                                                 |
| Agent bubble               | "Kinora: Done. Task for Dika…"                                   | Sender not identified                                                 |
| Typing indicator           | "Kinora is typing" (polite)                                      | Visual only (F-08)                                                    |
| Not-sent marker            | "Message not sent. Retry, button"                                | Color and text, not announced (F-08)                                  |
| Citation                   | "Source: School trip letter, button"                             | Small target, icon plus caption (F-03)                                |
| Task check                 | "Return library book, due 17 Nov, not completed, checkbox"       | Needs role and state (F-06)                                           |
| Status badge               | "Overdue" read as text                                           | OK, label present                                                     |
| Filter chip                | "Assignee: All, button, opens list"                              | Value must be part of the name (F-06)                                 |
| Swipe actions              | "Mark paid, action" in the actions menu                          | Custom actions needed so the rotor or TalkBack menu lists them (F-04) |
| FAB                        | "Add document, button"                                           | Icon only (F-06)                                                      |
| Step checklist row         | "Reading, done" / "Classifying, in progress" / "Saving, waiting" | State is icon and color only (F-08, F-10)                             |
| Upload progress            | "Uploading, 40 percent"                                          | Needs `role="progressbar"` (F-08)                                     |
| Toast                      | "Task completed. Undo, button" (polite)                          | Not announced unless `role="status"` (F-08, F-09)                     |
| Offline banner             | "No connection" (polite)                                         | Same                                                                  |
| Inline error               | "Email: invalid. Enter a valid email" (assertive)                | Needs `aria-invalid` and `aria-describedby` (F-11)                    |

## Priority fixes

1. **Draw and build focus, pressed and disabled states (F-02).** Affects keyboard, switch and low-vision users. Without a visible focus indicator they cannot see where they are. One shared rule covers every component.
2. **Give every icon-only and placeholder-only control a name and state (F-06), and announce changes (F-08).** Affects screen reader users. Without them the composer, attach, send, task check, FAB and every progress or error change are unusable or silent. Build these into the base components, not screen by screen.
3. **Plan for text scaling (F-07) and larger hit areas (F-03).** Affects low-vision and motor-impaired users. Use `min-height` and `rem`, and extend hit areas to 48 without changing the look.
4. **Add alternatives to swipe and pull (F-04, F-05).** Affects switch, keyboard and TalkBack users and anyone who cannot swipe. Remove member has no other path today.
5. **Form wiring (F-11).** `autocomplete`, `aria-invalid`, `aria-describedby`, visible password rule, paste allowed.
6. **Minor:** tab labels to 12 px (F-01), second cue on the selected segment (F-10), toast timing (F-09), brand color guardrail (F-13), language and headings (F-12).

## Before release

- Run Lighthouse or axe on the built web view, then test with TalkBack on Android and VoiceOver on iOS, with 200% font scale, with an external keyboard, and with reduce motion on.
- Add the accessibility check to the milestone "Done when" for each screen in [build-plan.md](../plan/build-plan.md).
