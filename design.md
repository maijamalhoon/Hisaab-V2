# Hisaab design system

The editable implementation lives in `design-system/tokens.js` and `design-system/components.css`. Treat these as the source of truth for visual tokens and shared styling. `index.html` currently consumes the design system directly; the gradual frontend migration should keep doing so rather than duplicating values in screens.

## Design principles

- Mobile-first, friendly, calm, and quick to scan.
- Use playful illustrations and small moments of motion to make money tracking feel approachable, not noisy.
- Make balances, direction (owed to me / I owe), and the primary action immediately clear.
- Preserve readability and predictable interaction over decoration.
- Support light and dark themes and honor reduced-motion preferences.

## Tokens

`tokens.js` contains:

- **Color:** light and dark semantic palettes: background, card, ink, muted text, soft surface, hero, money-in, money-out, and accent colors.
- **Radius:** named sizes from `xs` through `xl`, plus `pill`.
- **Spacing:** the shared 4 px-based spacing scale.
- **Typography:** display, heading, body, and small-text roles.
- **Elevation:** `e1`, `e2`, and `e3` shadows.
- **Motion:** named durations and spring, ease-out, and ease-in-out curves.
- **Icons:** the shared inline SVG path map and `ic(name, size)` helper.

Use semantic tokens instead of adding a new raw color, radius, shadow, or timing value. If a token needs to change, update its source here and verify both themes and the design-system page (`#system`).

## Shared component styles

The classes in `components.css` are the current visual components. Keep their naming and interaction patterns consistent while extracting them into typed components:

| Area | Existing styles |
| --- | --- |
| App layout and headers | `.app`, `.top`, `.rnd`, `.pg` |
| Balance and summary | `.hero`, `.sea`, `.plank`, `.nums`, `.net` |
| People and records | `.list`, `.pr`, `.pm`, `.amt`, `.due`, `.hist`, `.hr` |
| Buttons and filters | `.pill`, `.go`, `.fab`, `.chip`, `.opts` |
| Forms and selection | `input`, `textarea`, `.kinds`, `.amtf`, `.dts`, `.sc` |
| Overlays and feedback | `.sh`, `.pn`, `.bd`, `.toast`, `.lock`, `.stamp` |
| Accounts and spending | `.accb`, `.up`, `.mini`, `.prog`, `.sbar`, `.sr` |
| Welcome and empty states | `.welcome`, `.welcome-hero`, `.welcome-features`, `.empty`, `.empty-cta` |
| Design tools and illustrations | `.ds`, `.swg`, `.mot`, `.lab`, `.avb`, `.bigav` |

When adding a reusable component, provide its default, selected/active, disabled, focus-visible, and narrow-screen states where applicable. Keep app-specific layout in the screen/component layer rather than creating duplicate global styles.

## Motion

Use the shared motion tokens and short transitions for feedback. Motion must not be required to understand a state change. Keep the existing `prefers-reduced-motion: reduce` rule and check it when adding animation. Avoid looping animation on non-interactive content unless it contributes to the app's identity and remains subtle.

## Accessibility and interaction

- Use native buttons, inputs, and labels; provide accessible names for icon-only controls.
- Keep keyboard focus visible and maintain sensible focus order for sheets and dialogs.
- Do not communicate financial direction or status by color alone; include text, labels, or icons.
- Preserve touch-friendly targets and safe-area spacing on mobile.
- Ensure text and controls remain legible in both themes.

## Safe update workflow

1. Change a token or shared component in the source files above.
2. Run `npm test` and inspect the app in light and dark mode.
3. Check reduced motion and a narrow mobile viewport for layout and interaction regressions.
4. Update this document if the token system or shared component contract changes.
5. Record the verified change and any remaining browser/live-environment limitation in `PROGRESS.md`.
