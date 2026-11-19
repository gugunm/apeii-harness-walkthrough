# @apeii/mobile-ui

Ionic React components for `apps/mobile`, taken from `Rukun.pen`. Why this package exists: [decision 0006](../../docs/decision/0006-mobile-ui-package.md). Tokens: [design-system.md](../../docs/plan/design-system.md). Specs and known design drift: [handoff-spec.md](../../docs/ui-design/handoff-spec.md).

## Use

The app loads Ionic's core CSS and the two fonts, then imports the package once (it pulls in `theme.css` and `components.css`):

```tsx
import '@ionic/react/css/core.css'
import { setupIonicReact } from '@ionic/react'
import { Button, ChatBubble } from '@apeii/mobile-ui'

setupIonicReact({ mode: 'md' })
```

Fonts needed: DM Sans 400, 500, 600 and DM Serif Display 400. Components are presentational: no API calls, no router. `TabBar` goes inside `IonTabs`.

## Components

| Group      | Components                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------------ |
| Actions    | `Button` (filled, tonal, text, danger; loading), `Fab`, `FilterChip`, `Segment`, `Toggle`                    |
| Forms      | `TextField`, `PickerField` (date and select, opens a sheet)                                                  |
| Display    | `Badge`, `Avatar`, `IconTile`, `ProgressBar`, `Card`, `Logo`, `Brand`                                        |
| Lists      | `ListSection`, `ListGroup`, `ListRow`, `DetailRow`, `SwipeRow`, `TaskCheck`, `SkeletonList`                  |
| Navigation | `ScreenHeader`, `DetailHeader`, `TabBar`                                                                     |
| Chat       | `ChatBubble`, `TypingIndicator`, `Citation`, `UploadBubble`, `ProposalCard`, `ExamplePrompt`, `ChatComposer` |
| Feedback   | `Toast`, `OfflineBanner`, `EmptyState` (also for load errors), `StepChecklist`                               |
| Sheets     | `BottomSheet`, `SheetRow`, `ConfirmSheet`                                                                    |

Type styles are classes: `rk-type-display`, `rk-type-title`, `rk-type-body`, `rk-type-caption`, and so on (see `src/theme.css`).

## Check

```sh
pnpm --filter @apeii/mobile-ui typecheck
```
