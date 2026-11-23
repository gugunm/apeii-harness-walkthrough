# Kinora MVP — Screens and flows

Source: [PRD.md](PRD.md), [user-stories.md](user-stories.md), [data-model.md](data-model.md). Built with Ionic React + React Router (`docs/decision/0004-ionic-react-mobile-ui.md`). Sketches are rough wireframes; Ionic components give the final look.

## Screen list

| #   | Screen          | Kind           | Who               | Stories                  |
| --- | --------------- | -------------- | ----------------- | ------------------------ |
| A1  | Sign in         | Page (no tabs) | Everyone          | S-01                     |
| A2  | Sign up         | Page (no tabs) | New parent        | S-01                     |
| A3  | Create family   | Page (no tabs) | New parent        | S-02                     |
| T1  | Chat            | Tab            | Member with login | S-10–S-29, S-30, S-40–42 |
| T2  | Agenda          | Tab            | Member with login | S-13–S-15, S-21–S-29     |
| T3  | Documents       | Tab            | Member with login | S-30–S-34                |
| T4  | Family          | Tab            | Member with login | S-03, S-24, S-50         |
| D1  | Item detail     | Pushed page    | Member with login | S-15, S-23, S-27         |
| D2  | Document detail | Pushed page    | Member with login | S-32–S-34                |
| M1  | Review proposal | Modal          | Parent            | S-32                     |
| M2  | Add member      | Modal          | Parent            | S-03                     |
| M3  | MCP token       | Modal          | Parent            | S-50                     |

The PRD's 4 screens are the 4 tabs. Everything else is a step into or out of them. There is no expenses screen: expenses are added and listed in chat (S-28), so there are no charts or reports.

## Navigation

- **Signed out:** A1 ↔ A2 → A3 → tabs. No tab bar.
- **Signed in, no family:** always lands on A3.
- **Signed in with family:** bottom tab bar with T1–T4. App opens on **T1 Chat**.
- **Pushed pages** (D1, D2) slide in with a back arrow in the toolbar (Material style, no "Back" text); the edge swipe on iPhone also goes back. The tab bar stays.
- **Modals** (M1–M3) slide up and close with **Cancel** or after saving.
- **Push notification tap** opens D1 for that task, bill, event or reminder, on top of T2.
- **Proposal card in chat** opens D2 for that document; parents get the **Review** button there (M1).
- **Android back button:** closes a modal, then pops a pushed page, then goes to T1, then exits the app.
- Each tab keeps its own stack and scroll position when switching tabs.

```mermaid
flowchart LR
  A1[Sign in] <--> A2[Sign up]
  A2 --> A3[Create family]
  A1 -->|has family| T1
  A1 -->|no family| A3
  A3 --> T1

  subgraph Tabs
    T1[Chat]
    T2[Agenda]
    T3[Documents]
    T4[Family]
  end

  T1 -->|proposal card| D2[Document detail]
  T2 --> D1[Item detail]
  T3 --> D2
  D2 -->|parent| M1[Review proposal]
  T4 -->|parent| M2[Add member]
  T4 -->|parent| M3[MCP token]
  P((Push tap)) --> D1
```

## Shared states

Every screen uses the same patterns, so each screen below only lists what differs.

- **Loading:** skeleton rows (`IonSkeletonText`) for lists; a spinner only for button actions. Never a blank screen.
- **Error:** inline message with a **Retry** button in place of the content. A failed save shows a toast and keeps what the user typed.
- **Offline:** banner "No connection" at the top; actions that need the API are disabled.
- **401 from the API:** sign out and go to A1.
- **Pull to refresh** on every list.

## A1 Sign in

```
┌─────────────────────────┐
│         Kinora           │
│                         │
│  Email    [__________]  │
│  Password [__________]  │
│                         │
│  [      Sign in      ]  │
│                         │
│  New here? Create account│
└─────────────────────────┘
```

- **Shows:** email, password, **Sign in**, link to A2.
- **Can do:** sign in; go to A2.
- **Empty:** n/a.
- **Loading:** button shows a spinner, fields disabled.
- **Error:** wrong email or password → message under the form. Field errors (invalid email) under the field.
- After sign-in: has family → T1, no family → A3. Then ask for notification permission once (S-24).

## A2 Sign up

- **Shows:** name, email, password (8+ characters), **Create account**, link to A1.
- **Can do:** create account → A3.
- **Loading / error:** as A1. Duplicate email → "This email already has an account".

## A3 Create family

```
┌─────────────────────────┐
│  Create your family     │
│                         │
│  Family name [_______]  │
│                         │
│  [     Continue      ]  │
└─────────────────────────┘
```

- **Shows:** family name (1–60 characters), **Continue**.
- **Can do:** create the family; the user becomes its parent → T1.
- **Loading / error:** as A1.

## T1 Chat

```
┌─────────────────────────┐
│ Chat                    │
├─────────────────────────┤
│        remind Dika to   │
│   take out the trash ▸  │
│   every Monday          │
│                         │
│ ◂ Done. Task for Dika:  │
│   take out the trash,   │
│   every Monday.         │
│                         │
│ ┌─────────────────────┐ │
│ │ 📄 School trip letter│ │
│ │ Trip 5 Dec          │ │
│ │ Pay Rp150k by 1 Dec │ │
│ │ Waiting for a parent│ │
│ │            [Open ▸] │ │
│ └─────────────────────┘ │
├─────────────────────────┤
│ [📎] [Type a message ] ➤│
└─────────────────────────┘
│ Chat  Agenda  Docs  Family│
```

- **Shows:** the member's conversation, newest at the bottom. Agent replies, confirmations, source citations under answers (S-41), and proposal cards for documents with action items.
- **Can do:**
  - Send a message.
  - **📎 Attach:** action sheet with **Camera** and **Photo from gallery** (JPEG, PNG or WebP, max 10 MB; PDF later, see decision 0013) → uploads the document into the chat (S-30).
  - Tap a citation or proposal card → D2.
- **Empty:** first visit shows a greeting and 3 tappable example prompts: "Remind me to pay electricity on the 20th", "What's the Wi-Fi password?", "Add a task for Dika to clean his room by Saturday".
- **Loading:** history → skeleton bubbles. Waiting for a reply → typing indicator. Upload → the attachment bubble shows a progress bar, then "Reading…" while status is `processing`.
- **Error:** a failed send marks the bubble "Not sent · Retry". Retry does not create duplicates (S-25). A failed document shows "Could not read this file · Retry" with the failed step.

## T2 Agenda

```
┌─────────────────────────┐
│ Agenda                  │
│ [Tasks][Bills][Events]  │
│ [All ▾] [Open ▾]        │
├─────────────────────────┤
│ Overdue                 │
│ ○ Return library book   │
│   Dika · 17 Nov  🔴     │
│ Today                   │
│ ○ Take out the trash ↻  │
│   Dika · Mon 23 Nov     │
│ Later                   │
│ ○ Pay school trip       │
│   Mom · 1 Dec   Rp150k  │
└─────────────────────────┘
│ Chat  Agenda  Docs  Family│
```

One tab with section tabs (pills that scroll sideways, each with a count): **Tasks**, **Bills**, **Events**, **Reminders**. Items are added in chat; this screen is for seeing and ticking off.

- **Shows:**
  - **Tasks:** open tasks grouped Overdue / Today / Later, with assignee, due date, ↻ for repeating. Filters: assignee, Open / Done.
  - **Bills:** active bills with amount, next due date, payer, and **Paid** or **Unpaid** for the current period.
  - **Events:** upcoming events, soonest first, with date, time or "All day", attendee.
  - **Reminders:** upcoming reminders, soonest first, with day, time and who gets each. A reminder of a bill, event or task opens that item.
  - 🔒 marks `private` items (only the creator sees them).
- **Can do:**
  - Tap the circle → complete a task (S-15). Undo toast for 5 seconds.
  - Swipe a bill → **Mark paid** (S-27).
  - Swipe a plain reminder → **Delete**, after a confirmation (creator or a parent).
  - Tap any row → D1.
- **Empty:** per segment, for example "No open tasks. Ask in Chat: 'remind Dika to take out the trash every Monday'", with a **Go to Chat** button.
- **Loading / error:** shared states.

## T3 Documents

```
┌─────────────────────────┐
│ Documents               │
│ [All ▾]                 │
├─────────────────────────┤
│ Needs approval          │
│ 📄 School trip letter   │
│    school · Dika · 2 items│
│ Saved                   │
│ 🧾 Indomaret receipt    │
│    other · Sari · 12 Nov │
│ 📝 Wi-Fi password       │
│    note · Mom · 10 Nov  │
│ Failed                  │
│ 📄 IMG_2031.jpg  Retry  │
│                    (+)  │
└─────────────────────────┘
│ Chat  Agenda  Docs  Family│
```

- **Shows:** documents and notes grouped by status (Needs approval first for parents), with type, uploader and date. Filter by type (`school`, `bill`, `other`, `note`).
- **Can do:**
  - **+ Add** (floating button, bottom right above the tab bar): same action sheet as the chat attach button; the upload shows in chat and here.
  - Tap a row → D2.
  - **Retry** a failed document.
- **Empty:** "No documents yet. Snap a school letter, bill or receipt." with **+ Add**.
- **Loading / error:** shared states. A `processing` row shows a small spinner.

## T4 Family

```
┌─────────────────────────┐
│ Family: Keluarga Hadi   │
├─────────────────────────┤
│ Members          [+ Add]│
│ 👤 Mom      parent  ✓   │
│ 👤 Dad      parent  ✓   │
│ 👤 Sari     member  ✓   │
│ 👤 Dika     member  —   │
│   (✓ has login)         │
├─────────────────────────┤
│ Notifications   On  ▸   │
│ MCP access      ▸       │
│ Sign out                │
└─────────────────────────┘
│ Chat  Agenda  Docs  Family│
```

- **Shows:** family name, members with role and whether they have a login, notification status for this device, **MCP access** (parents only), **Sign out**.
- **Can do:**
  - Parent: **+ Add** → M2; swipe a member → **Remove** (confirm dialog).
  - Turn notifications on → system permission prompt; if denied, show how to enable it in phone settings.
  - Parent: **MCP access** → M3.
  - **Sign out** → removes this device's push token → A1.
- **Empty:** only the creator → hint "Add your family so you can assign tasks to them" with **+ Add**.
- **Loading / error:** shared states.

## D1 Item detail

One page for a task, bill, event or plain reminder, opened from T2 or a push tap.

```
┌─────────────────────────┐
│ ←                       │
│ Electricity bill  🔒    │
│ Rp420.000 · monthly, 20th│
│ Payer: Mom              │
│ Category: Utilities     │
│ From: PLN bill (doc) ▸  │
│                         │
│ This month: Unpaid      │
│ Reminders: 17 Nov 08:00 │
│            20 Nov 08:00 │
│                         │
│ [    Mark as paid    ]  │
└─────────────────────────┘
```

- **Shows:** all fields of the item, the source document link if any, upcoming reminders. Bills also show past payments.
- **Can do:** the one main action for the kind: **Complete** (task), **Mark as paid** (bill), **Delete event** (event, with a confirmation; only its creator or a parent), none for a reminder. Tap the source document → D2.
- **Empty:** n/a.
- **Loading / error:** shared states. An item that was deleted or is private to someone else → "This item is no longer available" and a back arrow.

## D2 Document detail

```
┌─────────────────────────┐
│ ←                [🗑]   │
│ School trip letter      │
│ school · Dika · 18 Nov  │
│ [ image preview       ] │
│                         │
│ Found 2 items           │
│ • Event: Trip, 5 Dec    │
│ • Task: Pay Rp150k by   │
│   1 Dec                 │
│                         │
│ [      Review       ]   │  ← parent only
│ Read text ▾             │
└─────────────────────────┘
```

- **Shows:** title, type, uploader, date, file preview (or note text), the proposal items if status is `needs approval`, records already created from it, and the read text (collapsed).
- **Can do:**
  - Parent: **Review** → M1.
  - Non-parent: sees "Waiting for a parent to approve".
  - Parent: **🗑 Delete** → confirm "Delete this document? Tasks made from it stay." (S-34).
- **Empty:** n/a.
- **Loading:** `processing` → steps shown as a checklist (Reading, Classifying, Saving, Finding items).
- **Error:** `failed` → failed step named, **Retry**.

## M1 Review proposal (parent)

```
┌─────────────────────────┐
│ Cancel   Review  Approve│
├─────────────────────────┤
│ Event                   │
│ Title [School trip    ] │
│ Date  [5 Dec 2026     ] │
│ Who   [Dika         ▾] │
│                  Remove │
├─────────────────────────┤
│ Task                    │
│ Title [Pay school trip] │
│ Due   [1 Dec 2026     ] │
│ Amount[Rp 150.000     ] │
│ Who   [Mom          ▾] │
│                  Remove │
├─────────────────────────┤
│ [ Reject all ]          │
└─────────────────────────┘
```

- **Shows:** one editable card per item with its kind, title, date, amount and assignee (default: the approving parent). Fields the model could not read are empty and marked "Please fill in" (S-61).
- **Can do:** edit fields, **Remove** an item, **Approve** (creates the records and reminders), **Reject all**, **Cancel** (keeps it pending).
- **Validation:** an item with an empty required field blocks **Approve** and is highlighted.
- **Loading:** **Approve** shows a spinner; double taps are ignored (no duplicates, S-32).
- **Error:** toast and the modal stays open with the edits.

## M2 Add member (parent)

- **Shows:** display name, role (`parent` / `member`), toggle **Can sign in**; when on, email, and an initial password (8+ characters) — the password is only needed when the email has no account yet; an existing account keeps its own password.
- **Can do:** **Save** → member appears in T4; **Cancel**.
- **Error:** duplicate name → message under the field; a user whose email already belongs to a family → message under the email field; an unknown email without a password → hint under the password field.

## M3 MCP token (parent)

- **Shows:** whether a token is active and when it was last used; **Create token** or **Revoke**.
- **Can do:** create → token shown once with **Copy** and the text "You will not see this again"; revoke → confirm dialog.
- **Error:** shared states.

## Main flows

### First run

1. A2 Sign up → A3 Create family → T1 Chat.
2. Notification permission prompt (once).
3. T4 Family → M2 add members.

### Add a task in chat

1. T1: "remind Dika to take out the trash every Monday".
2. Agent replies with a confirmation (or a clarifying question, S-11).
3. The task shows in T2 Tasks.

### Upload a school letter

1. T1: 📎 → Camera → photo.
2. Bubble shows progress, then "Reading…".
3. Agent replies "Saved: School trip letter. Found 2 items, waiting for a parent." with a proposal card.
4. Parent opens the card → D2 → **Review** → M1 → **Approve**.
5. The event and task show in T2; reminders are scheduled.

### Upload a receipt (kid)

1. T1: 📎 → Camera → receipt.
2. Agent replies "Saved: Indomaret receipt, Rp85.000, recorded as an expense." No approval.

### Reminder arrives

1. Push: "Pay school trip — due 1 Dec".
2. Tap → D1 for that task → **Complete**.

### Pay a bill

1. T2 Bills → swipe **Mark paid**, or chat "I paid the electricity bill".
2. The bill shows **Paid** for this month; its remaining reminders are canceled.
