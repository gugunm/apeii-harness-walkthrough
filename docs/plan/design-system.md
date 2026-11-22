# Kinora MVP — Design system (mobile)

Source: [screens.md](screens.md), `docs/decision/0004-ionic-react-mobile-ui.md`. Reference for designing `apps/mobile` in pen.dev and for the Ionic theme later. Token names are meant to be used as pen.dev variables and, later, as Ionic CSS variables.

## Choices

Each of these was confirmed by the user. Change one here before designing against a different value.

| Area       | Choice                                                                                    |
| ---------- | ----------------------------------------------------------------------------------------- |
| Language   | English UI text; sample data stays local ("Keluarga Hadi", "Rp150.000")                   |
| Platform   | Material look on iOS and Android (Ionic `mode="md"`), one set of designs                  |
| Feel       | Warm and friendly                                                                         |
| Brand      | Coral `#F2704E`                                                                           |
| Contrast   | Filled buttons and user chat bubbles use a darker coral `#C44D2B` so white text passes AA |
| Theme      | Light only (no dark mode in the MVP)                                                      |
| Background | Warm off-white, white cards on top                                                        |
| Type       | DM Serif Display for headings, DM Sans for everything else                                |
| Radius     | Soft, 12–16 px                                                                            |
| Elevation  | Soft shadows, no card borders                                                             |
| Chat       | User bubbles coral with white text; agent bubbles are white cards                         |
| Icons      | Ionicons, outline only (including the active tab)                                         |
| Status     | Green (paid / done), amber (due soon), red (overdue / error)                              |
| Text       | Neutral near-black                                                                        |
| Composer   | 12 px rounded input, send as a coral icon (no fill)                                       |
| Task check | Outline circle; done is a filled green circle with a white check                          |
| Filters    | Dropdown chips ("All ▾") that open a picker sheet                                         |
| Sections   | List section headers in DM Serif Display, sentence case                                   |
| Prompts    | Empty-chat example prompts as stacked coral-tint cards                                    |
| Sheets     | Custom bottom sheets for the attach menu, pickers and confirm dialogs                     |
| Swipe      | Mark paid green, Remove red                                                               |
| Progress   | Coral progress bar; checklist with green check (done), spinner (current), gray (pending)  |

## Frames

- Design frame: **360 × 800** (Material baseline phone). Check long screens at 412 × 915.
- Status bar 24 px at the top, gesture bar 24 px at the bottom: keep content out of both.
- Side gutter 16 px.

## Color

Contrast ratios are measured against the color the token sits on. AA needs 4.5:1 for text and 3:1 for UI boundaries and large text.

| Token                | Value     | Use                                                  | Contrast                      |
| -------------------- | --------- | ---------------------------------------------------- | ----------------------------- |
| `color/brand`        | `#F2704E` | Brand accent: illustrations, active tab indicator    | not for text (2.9:1 on white) |
| `color/primary`      | `#C44D2B` | Filled button, user chat bubble, selected segment    | white text 4.7:1              |
| `color/primary-text` | `#A63E20` | Links and coral text on the background; pressed fill | 6.0:1 on background           |
| `color/primary-tint` | `#FDE7DF` | Selected chip, tonal button, highlight               | `primary-text` on it 5.3:1    |
| `color/on-primary`   | `#FFFFFF` | Text and icons on `primary`                          |                               |
| `color/background`   | `#FFF8F3` | Page background                                      |                               |
| `color/surface`      | `#FFFFFF` | Cards, agent bubbles, sheets, tab bar, inputs        |                               |
| `color/text`         | `#1F1F1F` | Main text                                            | 15.7:1 on background          |
| `color/text-muted`   | `#666666` | Secondary text, timestamps, helper text              | 5.5:1 on background           |
| `color/outline`      | `#8A8A8A` | Input borders, unchecked controls                    | 3.3:1 on background           |
| `color/divider`      | `#EDE3DC` | List dividers (decorative only)                      |                               |
| `color/success`      | `#1E6B34` | Text/icon for paid, done                             | 5.8:1 on `success-tint`       |
| `color/success-tint` | `#E6F4EA` | Badge background                                     |                               |
| `color/warning`      | `#8A5300` | Text/icon for due soon                               | 5.7:1 on `warning-tint`       |
| `color/warning-tint` | `#FFF1D6` | Badge background, offline banner                     |                               |
| `color/danger`       | `#B3261E` | Overdue, errors, destructive actions                 | 5.4:1 on tint, 6.5:1 on white |
| `color/danger-tint`  | `#FDE4E1` | Badge and inline error background                    |                               |

Status is never shown by color alone: every badge has a label ("Paid", "Due in 2 days", "Overdue").

## Typography

DM Serif Display has one weight (400). Use it only for page titles and display text; all UI text is DM Sans.

| Token           | Font             | Size / line | Weight | Use                                       |
| --------------- | ---------------- | ----------- | ------ | ----------------------------------------- |
| `type/display`  | DM Serif Display | 32 / 40     | 400    | Empty-state and greeting headline         |
| `type/title-lg` | DM Serif Display | 28 / 36     | 400    | Sign in, sign up, create family headline  |
| `type/title`    | DM Serif Display | 22 / 28     | 400    | Toolbar title, modal title                |
| `type/section`  | DM Serif Display | 18 / 24     | 400    | List section header ("Overdue")           |
| `type/heading`  | DM Sans          | 18 / 24     | 600    | Card title                                |
| `type/body`     | DM Sans          | 16 / 24     | 400    | Main text, chat messages, inputs          |
| `type/body-sm`  | DM Sans          | 14 / 20     | 400    | Secondary text, list item subtitle        |
| `type/label`    | DM Sans          | 14 / 20     | 600    | Buttons, segments, input labels, tab text |
| `type/caption`  | DM Sans          | 12 / 16     | 500    | Timestamps, badges, citations             |
| `type/amount`   | DM Sans          | 18 / 24     | 600    | Money (`Rp350.000`), tabular numbers      |

## Spacing, radius, elevation

| Token           | Value                         | Use                                       |
| --------------- | ----------------------------- | ----------------------------------------- |
| `space/1`       | 4                             | Icon to text inside a badge               |
| `space/2`       | 8                             | Between related items                     |
| `space/3`       | 12                            | Inside chips, between bubbles             |
| `space/4`       | 16                            | Gutter, card padding, list item padding   |
| `space/6`       | 24                            | Between sections                          |
| `space/8`       | 32                            | Above page title, empty-state blocks      |
| `radius/sm`     | 8                             | Badges, small chips                       |
| `radius/md`     | 12                            | Buttons, inputs, segments, toasts         |
| `radius/lg`     | 16                            | Cards, chat bubbles, modals (top corners) |
| `radius/full`   | 999                           | Avatars, FAB                              |
| `shadow/card`   | 0 2 8 rgba(84, 48, 30, 0.08)  | Cards, agent bubbles                      |
| `shadow/raised` | 0 6 20 rgba(84, 48, 30, 0.12) | Sheets, FAB, toast                        |
| `size/touch`    | 48                            | Minimum touch target                      |

## Icons

- Ionicons outline (`*-outline`), 24 px in toolbars and tab bar, 20 px inside list items and buttons.
- Tabs: Chat `chatbubbles-outline`, Agenda `calendar-outline`, Documents `document-text-outline`, Family `people-outline`.
- Active tab: icon and label in `color/primary`; inactive in `color/text-muted`.

## Components

Each maps to an Ionic component in `md` mode. States to design: default, pressed, disabled, loading; error where it applies.

| Component        | Ionic                      | Spec                                                                                                                                                                                                                                                                       |
| ---------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button filled    | `IonButton`                | Height 48, `radius/md`, `primary` fill, `type/label` white. Pressed `primary-text`. Disabled 38% opacity. Loading: spinner replaces label                                                                                                                                  |
| Button tonal     | `IonButton fill="solid"`   | `primary-tint` fill, `primary-text` label. Secondary actions (Retry, Go to Chat)                                                                                                                                                                                           |
| Button text      | `IonButton fill="clear"`   | `primary-text` label, no fill. Cancel, links                                                                                                                                                                                                                               |
| Button danger    | `IonButton color="danger"` | `danger` fill, white label. Revoke, Remove                                                                                                                                                                                                                                 |
| Text input       | `IonInput fill="outline"`  | Height 56, `radius/md`, `outline` border, `surface` fill. Focus: 2 px `primary`. Error: `danger` border + message below                                                                                                                                                    |
| Toggle           | `IonToggle`                | On: `primary` track                                                                                                                                                                                                                                                        |
| Segment          | `IonSegment`               | Two-option choices (Role). Selected: `primary-tint` fill, `primary-text` label                                                                                                                                                                                             |
| Section tabs     | custom `SectionTabs`       | Agenda sections (4 labels). Pills in a row that scrolls sideways, `radius/full`, height 40. Selected: `primary` fill, white label. Others: `surface` fill, `divider` border, muted label. Optional count in a small round tint                                             |
| Toolbar          | `IonHeader` + `IonToolbar` | `background` fill, no shadow, title `type/title`, back arrow `arrow-back-outline`                                                                                                                                                                                          |
| Tab bar          | `IonTabBar`                | `surface` fill, `shadow/raised` upward, 4 tabs, label under icon                                                                                                                                                                                                           |
| Card             | `IonCard`                  | `surface`, `radius/lg`, `shadow/card`, padding `space/4`                                                                                                                                                                                                                   |
| List item        | `IonItem`                  | Min height 56, padding `space/4`, `divider` between rows, trailing badge or chevron                                                                                                                                                                                        |
| Badge            | `IonBadge`                 | `radius/sm`, `type/caption`, tint background + matching text color (success, warning, danger, primary)                                                                                                                                                                     |
| User bubble      | custom                     | Right aligned, max width 80%, `primary` fill, white `type/body`, `radius/lg` with bottom-right 4                                                                                                                                                                           |
| Agent bubble     | custom                     | Left aligned, max width 85%, `surface`, `shadow/card`, `radius/lg` with bottom-left 4                                                                                                                                                                                      |
| Citation         | custom                     | Under an agent bubble: `type/caption` `text-muted`, `document-text-outline` 16 px, tappable                                                                                                                                                                                |
| Proposal card    | `IonCard`                  | In chat: document title, item count, **Review** (parent) as button filled                                                                                                                                                                                                  |
| Typing indicator | custom                     | Agent bubble with 3 dots in `text-muted`                                                                                                                                                                                                                                   |
| Not-sent marker  | custom                     | Under the user bubble: `type/caption` `danger` "Not sent · Retry"                                                                                                                                                                                                          |
| FAB              | `IonFab`                   | 56, `radius/full`, `primary`, `add-outline` white, `shadow/raised`. **+ Add** on T3                                                                                                                                                                                        |
| Modal            | `IonModal`                 | Full-height sheet, `radius/lg` top corners, toolbar with **Cancel** (text) and title                                                                                                                                                                                       |
| Toast            | `IonToast`                 | `text` fill, white `type/body-sm`, `radius/md`, bottom above tab bar. Action (**Undo**) in `brand` `type/label` (5.7:1 on `text`)                                                                                                                                          |
| Offline banner   | custom                     | Top, `warning-tint` fill, `warning` text "No connection"                                                                                                                                                                                                                   |
| Skeleton         | `IonSkeletonText`          | `divider` color, same shape as the content it replaces                                                                                                                                                                                                                     |
| Empty state      | custom                     | `type/display` or `type/title` headline, `type/body` `text-muted` hint, tonal button                                                                                                                                                                                       |
| Avatar           | `IonAvatar`                | 40, `radius/full`, initials on `primary-tint` in `primary-text` `type/label`                                                                                                                                                                                               |
| Section header   | `IonListHeader`            | `type/section`, `text`, sentence case ("Overdue", "Needs approval"), padding top `space/6`, bottom `space/2`                                                                                                                                                               |
| Chat composer    | `IonFooter` + custom       | `surface` bar with top `divider`. Left `attach-outline` 24 in `text-muted`; input height 48, `radius/md`, `outline` border, `type/body`, placeholder "Type a message" in `text-muted`; right `send-outline` 24 in `primary`, `outline` color while empty. Grows to 4 lines |
| Example prompt   | custom                     | Full-width card, stacked with `space/2` gap, `primary-tint` fill, `radius/md`, padding `space/3` `space/4`, leading outline icon 20 in `primary-text`, `type/body` `text`. Tap sends the prompt                                                                            |
| Task check       | custom                     | 24 circle, 2 px `outline` border, 48 touch area. Done: `success` fill with white `checkmark-outline` 16. The row stays until the undo toast ends                                                                                                                           |
| Filter chip      | custom                     | Height 32, `radius/sm`, 1 px `outline` border, `type/label` `text`, trailing `chevron-down-outline` 16. A set filter (not "All") uses `primary-tint` fill and `primary-text`. Tap opens a picker sheet                                                                     |
| Bottom sheet     | `IonModal` (sheet)         | `surface`, `radius/lg` top corners, `shadow/raised`, drag handle 32 × 4 in `divider`. Optional `type/title` title. Rows height 56: leading icon 24 + `type/body`                                                                                                           |
| Attach sheet     | Bottom sheet               | Rows: `camera-outline` "Camera", `document-outline` "File" (image or PDF, max 10 MB)                                                                                                                                                                                       |
| Picker sheet     | Bottom sheet               | One row per option, selected row has trailing `checkmark-outline` in `primary`                                                                                                                                                                                             |
| Confirm sheet    | Bottom sheet               | `type/title` question, `type/body` `text-muted` detail, full-width stacked buttons: action (filled, or danger for destructive) then Cancel (text)                                                                                                                          |
| Date and select  | `IonInput` look            | Same as text input with trailing `calendar-outline` or `chevron-down-outline`; tap opens a bottom sheet (`IonDatetime` for dates)                                                                                                                                          |
| Swipe actions    | `IonItemSliding`           | Action width 88, white icon 24 above white `type/caption` label. **Mark paid**: `success` fill, `checkmark-outline`. **Remove**: `danger` fill, `trash-outline`                                                                                                            |
| Progress bar     | `IonProgressBar`           | Height 4, `radius/full`, `divider` track, `primary` fill (3.7:1 on track). Used in the upload bubble                                                                                                                                                                       |
| Step checklist   | custom                     | D2 processing. Row height 40, `type/body-sm`. Done: `checkmark-circle-outline` `success`. Current: spinner 20 in `primary`, label `text`. Pending: `ellipse-outline` `outline`, label `text-muted`. Failed: `alert-circle-outline` `danger` + **Retry** text button        |

## Not decided yet

Ask before designing these:

- Logo and app icon: decided, see [0001-logo-and-app-icon.md](../product/0001-logo-and-app-icon.md). Files are in `docs/ui-design/logo/`.
- Illustrations for empty states (style, or none).
- Motion beyond Ionic defaults.
