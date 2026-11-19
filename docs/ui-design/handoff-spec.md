# Kinora mobile: developer handoff spec

Handoff for `apps/mobile` (Ionic React, `mode="md"`, Capacitor). Source of the visuals: `Rukun.pen` (pen.dev). Source of intent: [screens.md](../plan/screens.md) and [design-system.md](../plan/design-system.md). This file does not repeat every token description. It tells you what to build, with which values, in which states, and where the design file and the docs disagree.

Accessibility requirements live in [accessibility-review.md](accessibility-review.md). Logo and app icons are in [logo/](logo/).

## 1. Scope

| Group           | Screens                                                                                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Auth            | A1 Sign in, A2 Sign up, A3 Create family                                                                                            |
| Tabs            | T1 Chat (plus empty), T2 Agenda, T3 Documents, T4 Family                                                                            |
| Pushed          | D1 Item detail, D2 Document detail                                                                                                  |
| Modals          | M1 Review proposal, M2 Add member, M3 MCP token                                                                                     |
| Sheets / states | S1 Attach, S2 Picker, S3 Confirm, S4 Document processing, S5 Undo toast, S6 Chat states, S7 Loading and offline, S8 Error and retry |

Light theme only. English UI text. Sample data stays local ("Keluarga Hadi", `Rp150.000`).

## 2. Design tokens

Names match the pen.dev variables in `Rukun.pen`. Use them as CSS custom properties; do not hardcode hex in components.

### Color

| Token               | Hex       | Use                                                 |
| ------------------- | --------- | --------------------------------------------------- |
| `--rk-brand`        | `#F2704E` | Illustrations, logo. Never text or UI boundaries.   |
| `--rk-primary`      | `#C44D2B` | Filled button, user bubble, FAB, send icon, focus   |
| `--rk-primary-text` | `#A63E20` | Links, coral text, pressed fill, selected segment   |
| `--rk-primary-tint` | `#FDE7DF` | Selected chip and segment, tonal button, prompts    |
| `--rk-on-primary`   | `#FFFFFF` | Text and icons on `primary`                         |
| `--rk-background`   | `#FFF8F3` | Page background                                     |
| `--rk-surface`      | `#FFFFFF` | Cards, agent bubbles, sheets, tab bar, inputs       |
| `--rk-text`         | `#1F1F1F` | Main text                                           |
| `--rk-text-muted`   | `#666666` | Secondary text, timestamps, placeholders            |
| `--rk-outline`      | `#8A8A8A` | Input borders, unchecked controls                   |
| `--rk-divider`      | `#EDE3DC` | List dividers, skeletons, sheet handle (decorative) |
| `--rk-success`      | `#1E6B34` | Paid, done (on `success-tint`)                      |
| `--rk-success-tint` | `#E6F4EA` | Badge background                                    |
| `--rk-warning`      | `#8A5300` | Due soon (on `warning-tint`)                        |
| `--rk-warning-tint` | `#FFF1D6` | Badge background, offline banner                    |
| `--rk-danger`       | `#B3261E` | Overdue, errors, destructive actions                |
| `--rk-danger-tint`  | `#FDE4E1` | Badge and inline error background                   |

Pairings that are allowed are listed with measured ratios in [accessibility-review.md](accessibility-review.md#color-contrast-check). Use only those pairings for text.

### Ionic mapping

Minimum theme, in the global stylesheet. Generate the remaining shade and tint variables with Ionic's color generator from these values.

```css
:root {
  --ion-font-family: 'DM Sans', sans-serif;
  --ion-background-color: #fff8f3;
  --ion-text-color: #1f1f1f;

  --ion-color-primary: #c44d2b;
  --ion-color-primary-rgb: 196, 77, 43;
  --ion-color-primary-contrast: #ffffff;
  --ion-color-primary-contrast-rgb: 255, 255, 255;
  --ion-color-primary-shade: #a63e20;

  --ion-color-success: #1e6b34;
  --ion-color-success-rgb: 30, 107, 52;
  --ion-color-warning: #8a5300;
  --ion-color-warning-rgb: 138, 83, 0;
  --ion-color-danger: #b3261e;
  --ion-color-danger-rgb: 179, 38, 30;
}
```

### Typography

DM Serif Display has one weight (400). Use it only for the rows marked serif. Everything else is DM Sans.

| Token           | Family | Size / line | Weight | Use                                      |
| --------------- | ------ | ----------- | ------ | ---------------------------------------- |
| `type/display`  | serif  | 32 / 40     | 400    | Empty-state and greeting headline        |
| `type/title-lg` | serif  | 28 / 36     | 400    | Sign in, sign up, create family headline |
| `type/title`    | serif  | 22 / 28     | 400    | Toolbar title, modal title               |
| `type/section`  | serif  | 18 / 24     | 400    | List section header                      |
| `type/heading`  | sans   | 18 / 24     | 600    | Card title                               |
| `type/body`     | sans   | 16 / 24     | 400    | Main text, chat messages, inputs         |
| `type/body-sm`  | sans   | 14 / 20     | 400    | Secondary text, list subtitle            |
| `type/label`    | sans   | 14 / 20     | 600    | Buttons, segments, input labels, tabs    |
| `type/caption`  | sans   | 12 / 16     | 500    | Timestamps, badges, citations            |
| `type/amount`   | sans   | 18 / 24     | 600    | Money, tabular numbers                   |

Use `rem` for font sizes so system font scaling works (see accessibility finding F-07). Money uses `font-variant-numeric: tabular-nums`.

### Spacing, radius, elevation, size

| Token           | Value                           | Use                                     |
| --------------- | ------------------------------- | --------------------------------------- |
| `space/1`       | 4                               | Icon to text inside a badge             |
| `space/2`       | 8                               | Between related items                   |
| `space/3`       | 12                              | Inside chips, between bubbles           |
| `space/4`       | 16                              | Gutter, card padding, list item padding |
| `space/6`       | 24                              | Between sections                        |
| `space/8`       | 32                              | Above page title, empty-state blocks    |
| `radius/sm`     | 8                               | Badges, small chips                     |
| `radius/md`     | 12                              | Buttons, inputs, segments, toasts       |
| `radius/lg`     | 16                              | Cards, chat bubbles, modal top corners  |
| `radius/full`   | 999                             | Avatars, FAB                            |
| `shadow/card`   | `0 2 8 rgba(84, 48, 30, 0.08)`  | Cards, agent bubbles                    |
| `shadow/raised` | `0 6 20 rgba(84, 48, 30, 0.12)` | Sheets, FAB, toast, tab bar (upward)    |
| `size/touch`    | 48                              | Minimum touch target                    |

## 3. Layout

- Design frame 360 × 800 (Material baseline). Verify long screens at 412 × 915.
- Side gutter 16. Section gap 24. Screen top padding for the auth pages 40, horizontal 24.
- The status bar and gesture bar in `Rukun.pen` (`StatusBar` component, 44 high) are device mockups. Do not build them. Use `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
- Tab screens: toolbar 56, content scrolls, composer (T1 only) 64 above the tab bar, tab bar 72.
- Only portrait is designed. Do not lock orientation; check that nothing breaks in landscape.
- Breakpoints: phone only. The platform web app is a separate app and does not use this layout.

## 4. Components

Ionic component in `md` mode unless marked custom. Every interactive component needs these states: default, pressed, focus-visible, disabled, and loading or error where it applies. The design file shows default, loading, offline and error only (see section 9, item 1).

| Component      | Build with                 | Key values                                                                                                         | States and behavior                                                                                                                  |
| -------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Button filled  | `IonButton`                | Height 48, `radius/md`, fill `primary`, label `type/label` white                                                   | Pressed fill `primary-text`. Disabled 38% opacity. Loading: spinner replaces label, button disabled, width unchanged                 |
| Button tonal   | `IonButton fill="solid"`   | Fill `primary-tint`, label `primary-text`                                                                          | Retry, Go to Chat, Review secondary                                                                                                  |
| Button text    | `IonButton fill="clear"`   | Label `primary-text`, no fill                                                                                      | Cancel, links. Hit area still 48                                                                                                     |
| Button danger  | `IonButton color="danger"` | Fill `danger`, white label                                                                                         | Revoke, Remove, delete confirm                                                                                                       |
| Text input     | `IonInput fill="outline"`  | Height 56, `radius/md`, 1 px `outline` border, `surface` fill, label above (14/600), 6 gap to field                | Focus: 2 px `primary`. Error: `danger` border plus message below. Disabled: 38% opacity. Label stays visible, never placeholder-only |
| Toggle         | `IonToggle`                | On track `primary`                                                                                                 | Label text next to it, whole row tappable                                                                                            |
| Segment        | `IonSegment`               | Container 40 high in the design, selected `primary-tint` fill with `primary-text` label                            | Selected state also needs a non-color cue (see accessibility F-10)                                                                   |
| Toolbar        | `IonHeader`+`IonToolbar`   | Height 56, `background` fill, no shadow, title `type/title`, back `arrow-back-outline`                             | Pushed pages show back arrow, no "Back" text                                                                                         |
| Tab bar        | `IonTabBar`                | `surface`, `shadow/raised` upward, 4 tabs, label under icon, icon `*-outline` 24                                   | Active: icon and label `primary`, pill behind icon. Inactive `text-muted`. Keeps own stack and scroll per tab                        |
| Card           | `IonCard`                  | `surface`, `radius/lg`, `shadow/card`, padding 16                                                                  | No border                                                                                                                            |
| List item      | `IonItem`                  | Min height 56, padding 16, `divider` between rows, trailing badge or chevron                                       | Pressed: ripple. Whole row is the tap target                                                                                         |
| Badge          | `IonBadge`                 | `radius/sm`, `type/caption`, tint background with matching text                                                    | Always has a text label                                                                                                              |
| User bubble    | custom                     | Right, max width 80%, fill `primary`, white `type/body`, `radius/lg` with bottom-right 4                           | Failed: caption below `danger` "Not sent · Retry"                                                                                    |
| Agent bubble   | custom                     | Left, max width 85%, `surface`, `shadow/card`, `radius/lg` with bottom-left 4                                      | Typing: three dots in `text-muted`                                                                                                   |
| Citation       | custom                     | Under agent bubble, `type/caption` `text-muted`, `document-text-outline` 16                                        | Tap opens D2. Extend hit area to 48 high                                                                                             |
| Proposal card  | `IonCard`                  | Document title, item count, status line. **Review** filled button for parents                                      | Non-parent: "Waiting for a parent to approve"                                                                                        |
| Chat composer  | `IonFooter` + custom       | `surface` bar, top `divider`, attach 24 `text-muted`, input `radius/md` 1 px `outline`, send 24                    | Send icon `primary`, `outline` color while empty. Input grows to 4 lines then scrolls. Placeholder "Type a message"                  |
| Example prompt | custom                     | Full width, `primary-tint`, `radius/md`, padding 12 16, leading icon 20 `primary-text`, `type/body`                | Tap sends the prompt. Stacked, 8 gap                                                                                                 |
| Task check     | custom                     | 24 circle, 2 px `outline`, 48 touch area. Done: `success` fill, white check 16                                     | Row stays until undo toast ends                                                                                                      |
| Filter chip    | custom                     | Height 32, `radius/sm`, 1 px `outline`, `type/label`, trailing `chevron-down-outline` 16                           | Set filter: `primary-tint` fill, `primary-text`. Tap opens picker sheet. Hit area to 48 high                                         |
| FAB            | `IonFab`                   | 56, `radius/full`, `primary`, `add-outline` white, `shadow/raised`, bottom right above tab bar                     | T3 only. Label "Add document" for assistive tech                                                                                     |
| Bottom sheet   | `IonModal` (sheet)         | `surface`, `radius/lg` top, `shadow/raised`, handle 32 × 4 `divider`, rows 56 (icon 24 + `type/body`)              | Closes on scrim tap, Cancel, Android back, drag down                                                                                 |
| Modal          | `IonModal`                 | Full height, `radius/lg` top, toolbar with **Cancel** and title                                                    | Android back closes it                                                                                                               |
| Toast          | `IonToast`                 | `text` fill, white `type/body-sm`, `radius/md`, above tab bar. Action in `brand` `type/label`                      | Undo toast 5 s. See accessibility F-09                                                                                               |
| Offline banner | custom                     | Top, `warning-tint`, `warning` text "No connection"                                                                | Disables actions that need the API                                                                                                   |
| Skeleton       | `IonSkeletonText`          | `divider` color, same shape as content                                                                             | Shown while loading lists, never a blank screen                                                                                      |
| Swipe actions  | `IonItemSliding`           | Action width 88. **Mark paid** `success`, **Remove** `danger`, white icon 24 over caption                          | Must have a non-swipe alternative (accessibility F-04)                                                                               |
| Progress bar   | `IonProgressBar`           | Height 4, `radius/full`, track `divider`, fill `primary`                                                           | Upload bubble                                                                                                                        |
| Step checklist | custom                     | Row 40, `type/body-sm`. Done `success` check. Current `primary` spinner. Pending `outline` circle. Failed `danger` | Failed row shows **Retry** text button                                                                                               |
| Avatar         | `IonAvatar`                | 40, `radius/full`, initials in `primary-text` on `primary-tint`                                                    | Initials are decorative, name is in the row text                                                                                     |
| Empty state    | custom                     | `type/display` or `type/title`, `type/body` `text-muted` hint, tonal button                                        | One per list and segment                                                                                                             |

## 5. Screens

Common to every screen: pull to refresh on lists, shared loading, error and offline states from section 6, `family_id` scoping on every request (see [AGENTS.md](../../AGENTS.md)).

### A1 Sign in, A2 Sign up, A3 Create family

- Layout: vertical, gap 28, padding 40 24 24 24. Brand block (logo 80 × 80, `radius` 36, wordmark "Kinora" serif 34, tagline 14 `text-muted`), form (gap 16), footer link.
- A1 fields: Email, Password. Button **Sign in**. Footer "New here? **Create account**" (link in `primary-text`).
- A2 fields: Name, Email, Password (8+ characters, hint always visible). Button **Create account**.
- A3 field: Family name (1 to 60 characters). Button **Continue**.
- Input attributes: `type="email"` with `autocomplete="email"`, `autocomplete="current-password"` (A1) and `new-password` (A2), `autocomplete="name"`. Never block paste.
- Loading: button spinner, fields disabled. Error: wrong credentials message under the form, field errors under the field, duplicate email "This email already has an account".
- After sign in: family exists then T1, otherwise A3. Ask notification permission once.
- Logo: use [logo/rukun-logo-white.svg](logo/rukun-logo-white.svg) tile or the bare mark [logo/rukun-mark.svg](logo/rukun-mark.svg). Alt text "Kinora".

### T1 Chat

- Structure: toolbar (title "Chat"), messages (scroll, newest at bottom, auto-scroll only when the user is at the bottom), composer, tab bar.
- Message types: user bubble, agent bubble, citation row, proposal card, upload bubble (progress then "Reading…"), typing indicator.
- Empty (`T1 Chat Empty`): greeting in `type/display`, three example prompts: "Remind me to pay electricity on the 20th", "What's the Wi-Fi password?", "Add a task for Dika to clean his room by Saturday".
- Attach button opens S1 (Camera, File: image or PDF, max 10 MB).
- Failed send: bubble marked "Not sent · Retry". Retry must reuse the same client message id so no duplicates are created.
- Long messages wrap. Max bubble width as in components. Very long unbroken strings (URLs) use `overflow-wrap: anywhere`.
- Keyboard open: composer stays above the keyboard, tab bar hides or moves under it (Ionic default).

### T2 Agenda

- Toolbar, segment (**Tasks**, **Bills**, **Events**), filter chips row, grouped list, tab bar.
- Tasks: groups Overdue, Today, Later (section header serif 18). Row: check, title, assignee and due date, repeat icon for recurring, lock icon for private. Filters: assignee, Open or Done.
- Bills: amount (`type/amount`), next due date, payer, badge Paid or Unpaid. Swipe to **Mark paid**.
- Events: date, time or "All day", attendee, soonest first.
- Status badges: Paid (success), Due in N days (warning), Overdue (danger).
- Complete a task: row shows done state, undo toast 5 s (S5), then removes from Open.
- Empty per segment with hint and **Go to Chat** tonal button.

### T3 Documents

- Toolbar, one filter chip (type: school, bill, other, note), list grouped Needs approval, Saved, Failed, FAB **+ Add** bottom right above the tab bar.
- Row: type icon, title, "type · uploader · date", trailing spinner for `processing`, **Retry** for failed.
- Needs approval group is first for parents.
- Empty: "No documents yet. Snap a school letter, bill or receipt." with **+ Add**.

### T4 Family

- Toolbar "Family: <name>". Members section with **+ Add** (parents). Row: avatar, name, role, login check (and a text equivalent: "Can sign in" or "No login").
- Settings rows: Notifications (state On or Off), MCP access (parents), **Sign out**.
- Swipe a member: **Remove** with confirm sheet (S3). Alternative path required (F-04).
- Notifications denied: show how to enable them in phone settings.
- Only the creator exists: hint "Add your family so you can assign tasks to them".

### D1 Item detail (pushed)

- Back arrow, title (with lock icon when private), amount and recurrence line, fields (payer, category, source document link), this-month status, reminders list, past payments for bills.
- One main action by kind: **Complete**, **Mark as paid**, or none.
- Deleted or private-to-someone-else item: "This item is no longer available" with back arrow.

### D2 Document detail (pushed)

- Back arrow, delete (parents), title, meta line, file preview or note text, "Found N items" list, records already created, **Review** (parent only) or "Waiting for a parent to approve", collapsed "Read text".
- `processing`: step checklist (Reading, Classifying, Saving, Finding items). `failed`: failed step named with **Retry**.
- Delete: confirm sheet "Delete this document? Tasks made from it stay."

### M1 Review proposal (modal, parent)

- Toolbar: **Cancel**, title "Review", **Approve**. One card per item (Event or Task): Title, Date, Amount (tasks), Who (select), **Remove**. Footer **Reject all**.
- Validation: a required field left empty blocks **Approve** and highlights the item. Unreadable fields start empty with "Please fill in".
- **Approve**: spinner, ignore repeat taps. Error: toast, modal stays with edits.
- Amount input: numeric keyboard (`inputmode="numeric"`), formatted as `Rp150.000`.

### M2 Add member (modal, parent)

- Display name, role (parent or member), toggle **Can sign in**. When on: email, initial password (8+ characters). **Save**, **Cancel**.
- Errors under the field for duplicate name or email.

### M3 MCP token (modal, parent)

- Token status and last used time. **Create token** shows the token once with **Copy** and "You will not see this again". **Revoke** opens a confirm sheet.
- The token text must be selectable and copyable. Announce "Copied" via toast.

### Sheets and states

| Frame                  | Content                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------- |
| S1 Attach sheet        | Section label "Add to chat", rows Camera and File (image or PDF, max 10 MB)           |
| S2 Picker sheet        | One row per option, selected row has trailing check in `primary`                      |
| S3 Confirm sheet       | Title question, muted detail, full-width action (filled or danger) then Cancel (text) |
| S4 Document processing | Step checklist, failed step with Retry                                                |
| S5 Undo toast          | "Task completed" with **Undo**, 5 s                                                   |
| S6 Chat states         | Typing, upload progress, "Not sent · Retry", citations                                |
| S7 Loading and offline | Skeleton rows, "No connection" banner, disabled actions                               |
| S8 Error and retry     | Inline error with **Retry** in place of the content                                   |

## 6. Shared states

| State   | Behavior                                                                                                 |
| ------- | -------------------------------------------------------------------------------------------------------- |
| Loading | Skeleton rows for lists, same shape as content. Spinner only inside a button that was tapped.            |
| Error   | Inline message plus **Retry** in place of the content. A failed save shows a toast and keeps typed text. |
| Offline | `warning-tint` banner "No connection" at the top. Actions that need the API are disabled, not hidden.    |
| 401     | Sign out and go to A1.                                                                                   |
| Refresh | Pull to refresh on every list. Also provide a non-gesture way (F-05).                                    |
| Upload  | Progress bar, then "Reading…" while status is `processing`, then agent reply.                            |

## 7. Motion

Use Ionic defaults: pushed pages slide, modals and sheets slide up, tab switches have no transition. Custom motion is not decided yet (see design-system.md, "Not decided yet"). The durations below are proposed defaults, not decisions. Confirm before polishing:

| Element     | Trigger         | Behavior                                   | Duration   |
| ----------- | --------------- | ------------------------------------------ | ---------- |
| Typing dots | Waiting         | Looping fade, stops when the reply arrives | 1.2 s loop |
| Task done   | Tap check       | Fill to `success`, check appears           | 150 ms     |
| Toast       | Complete, error | Slide up, auto dismiss                     | 5 s shown  |
| Spinner     | Loading         | Rotation (Ionic spinner)                   | default    |

Respect `prefers-reduced-motion`: replace slides and loops with fades or static states.

## 8. Edge cases

Limits marked "proposed" (truncation lengths, list size) are not in the PRD or screens doc. Confirm them or change them before building.

- **Locale:** money is `Rp` plus thousands separator `.` (no decimals): `Rp150.000`. Dates in the user's locale, shown as "17 Nov", "Mon 23 Nov". Agent messages and data can be Indonesian while the UI is English: mark that text with `lang="id"` where the language is known.
- **Long text:** titles truncate to one line with ellipsis in list rows (full text in D1 and D2). Chat bubbles wrap. Member names truncate in rows with an ellipsis (proposed: one line). Family name (up to 60 characters) wraps to two lines in the toolbar (proposed).
- **Many items:** lists paginate or virtualize past about 100 rows (proposed). Chat history loads older messages on scroll up.
- **Large font:** Android font scale and iOS Dynamic Type up to 200% must not clip. Rows grow, tab bar labels may wrap or truncate with the icon still visible.
- **Slow network:** skeleton immediately, then content. Sends are optimistic with the failed state after timeout.
- **Empty and missing data:** every list has an empty state. Missing assignee shows "Unassigned". Missing due date shows no date line, not "null".
- **Private items:** 🔒 means only the creator sees it. Never show a private item to others, not even as a count.
- **Permissions denied:** camera and notification denial show instructions to enable them in phone settings.
- **Upload limits:** more than 10 MB or an unsupported type shows an inline error before upload.
- **Double taps:** Approve, Send, Create account and Mark paid ignore repeat taps while loading.

## 9. Differences between `Rukun.pen`, the docs and the code

Measured in `Rukun.pen`. The design-system tokens are the source of truth unless the owner decides otherwise. Resolve these in the design file or in [design-system.md](../plan/design-system.md), do not guess in code.

| #   | Item                 | design-system.md                                           | `Rukun.pen`                                             | Note                                                                                 |
| --- | -------------------- | ---------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1   | Component states     | default, pressed, disabled, loading, error, focus on input | Only loading, offline and error frames exist            | Pressed, disabled and focus-visible are not drawn. Build from the rules in section 4 |
| 2   | Filled button height | 48                                                         | 52 (Sign in)                                            | Label 15 px vs `type/label` 14                                                       |
| 3   | Type scale           | 12, 14, 16, 18+                                            | 13 px (29 texts) and 15 px (57 texts) also used         | Not in the scale                                                                     |
| 4   | Composer input       | height 48, 16 px                                           | height 44, 15 px                                        |                                                                                      |
| 5   | FAB                  | 56                                                         | 52                                                      |                                                                                      |
| 6   | Tab bar              | icon 24, label caption 12                                  | icon 22, label 11                                       | 11 px is below the caption token                                                     |
| 7   | Bottom sheet         | top radius 16, handle 32 × 4                               | top radius 20, handle 36 × 4                            |                                                                                      |
| 8   | Status bar           | 24 px                                                      | 44 px mock                                              | Mock only, use safe-area insets                                                      |
| 9   | Logo and app icon    | "later", empty placeholder on A1                           | Logo tile on A1, three variants on the Brand Logo frame | Decided in this change: see [logo/](logo/)                                           |

## 10. Assets

| File                                                  | Use                                                                                                  |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `logo/rukun-logo-coral.svg`                           | Primary app icon tile (white mark on `primary`)                                                      |
| `logo/rukun-logo-dark.svg`                            | Dark tile variant                                                                                    |
| `logo/rukun-logo-white.svg`                           | Light tile variant (used on A1)                                                                      |
| `logo/rukun-mark.svg`                                 | Mark only, transparent, for splash and in-app use                                                    |
| `logo/app-icon/ios-1024.png`                          | iOS App Store icon, square, no alpha (OS applies the mask)                                           |
| `logo/app-icon/icon-{512,192,180,167,152,120,48}.png` | Android Play Store (512), web and iOS device sizes                                                   |
| `logo/app-icon/android-foreground-432.png`            | Android adaptive icon foreground, transparent, mark inside the safe zone. Background color `#C44D2B` |
| `logo/app-icon/rounded-512.png`                       | Rounded preview for docs and store listing mockups                                                   |

Capacitor: generate platform icons and splash from the 1024 icon with `@capacitor/assets` once `apps/mobile` exists. Adding that package needs approval (see AGENTS.md).

The mark is five dots (brand, warning, success, primary, brand) and a smile in `primary`. Do not recolor it outside the three tile variants. Keep clear space of one dot diameter around the mark.
