# UI design deliverables

Outputs from `Rukun.pen` (pen.dev) for building `apps/mobile`. Plan docs stay in [docs/plan/](../plan/).

| File                                               | What it is                                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [handoff-spec.md](handoff-spec.md)                 | Layout, tokens, component props, states, edge cases, and design-versus-docs drift           |
| [accessibility-review.md](accessibility-review.md) | WCAG 2.1 AA audit of the design: findings, contrast table, keyboard and screen reader notes |
| [logo/](logo/)                                     | Logo SVGs and app icon PNGs                                                                 |

## logo/

| Path                                             | Contents                                                      |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `rukun-logo-coral.svg`                           | App icon tile, white mark on `primary`                        |
| `rukun-logo-dark.svg`                            | Dark tile                                                     |
| `rukun-logo-white.svg`                           | Light tile (sign-in screen)                                   |
| `rukun-mark.svg`                                 | Mark only on transparent                                      |
| `app-icon/ios-1024.png`                          | iOS store icon, full-bleed square, no alpha                   |
| `app-icon/icon-{512,192,180,167,152,120,48}.png` | Store and device sizes, scaled from the 1024 icon             |
| `app-icon/android-foreground-432.png`            | Adaptive icon foreground on transparent. Background `#C44D2B` |
| `app-icon/rounded-512.png`                       | Rounded preview                                               |

Decision: [docs/product/0001-logo-and-app-icon.md](../product/0001-logo-and-app-icon.md).

## Regenerating

`Rukun.pen` is the source. Export again from the "Brand Logo" frame if the logo changes, then overwrite these files. The three tile frames sit inside a parent that is rotated 180 degrees and flipped, so copy the dots group and reset `rotation` and `flipX` before exporting, or the mark comes out upside down.
