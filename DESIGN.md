# Hisaab design system

The editable implementation lives in `design-system/tokens.js` and `design-system/components.css`. Treat these as the source of truth for visual tokens and shared styling. `index.html` currently consumes the design system directly; the gradual frontend migration should keep doing so rather than duplicating values in screens.

The typed frontend now consumes those same sources. `frontend/src/styles.css` holds screen composition and interaction-specific rules. The shared `review-` class prefix is retained for compatibility with `design-review/`; it does not imply that the real app uses sample storage.

## Design principles

### Approved reference-led direction

The original `index.html` is the benchmark, not a neutral finance dashboard. Preserve its Bricolage Grotesque lettering, lilac background, plum hero, mango actions, irregular rounded corners, seeded characters and seesaw. Overview pairs the seesaw with account balances and this month’s spending. People has a separate, focused destination. Use whitespace instead of additional summary panels.

Labels stay short: People, Accounts, Spending, Add. Remove taglines and repeated explanations inside the app. Show necessary recovery, privacy and payment warnings at the decision where they matter.

### Applied design skills

- GPT Taste `worktop`: frequent tasks beside their results; the desktop Overview pairs the seesaw with financial summaries without a sidebar. Mobile stacks the same content. Bottom navigation is Overview, People, Add, Accounts, Spending, as requested after the first review.
- GPT Taste `stage` and typography: the landing page leads with one interactive seesaw and a compact headline. Keep the supplied wordmark and font rather than adopting the style draw’s default typeface.
- Workspace guidance: preserve drafts after rejected saves, expose the balance effect in forms, and return focus after dialogs.
- Character guidance: use the original avatar generator without changing its seeded output. Motion follows a real action or balance change and settles once; reduced motion shows the final state directly.
- A character tap flips the original figure into a happy expression, briefly shows a greeting, and optionally plays a locally synthesized chuckle. A fully repaid balance produces one small celebration with Undo. No downloaded audio, speech service, microphone access, or autoplay is used. Sound and haptics start off and can be enabled independently. Browser/device support determines vibration availability; audible quality and real phone haptics still need device checks.
- Navigation icons settle once on selection, new pages arrive with a short fade, and landing sections reveal on scroll. Reduced motion removes the flip, travel, reveal and sparkle effects. Financial amounts always show the final exact value rather than animated intermediate amounts.
- Data-picture guidance: spending charts start at zero, use real paisa totals, label values directly, and include exact accessible values. Transfers never appear as spending.
- DesignMD was installed and searched; no suitable template was returned. No downloaded template defines this design.
- The React review skill was applied to the typed components: screen files were separated, shared activity/header components extracted, imports checked strictly, global listeners cleaned up, refresh requests deduplicated and async copy changes tested. Existing project CSS is retained rather than introducing another UI framework.

### Playful layer (January 2027)

Requested direction: as playful, exciting and fresh as possible while staying clean. The lilac/plum identity, lettering, seeded characters and seesaw stay; the boldness goes into making them mean something. Styles live in `frontend/src/play.css`.

- **Playground** (`components/Playground.tsx`): the seesaw holds the person’s own people. Left owes you, right is owed by you. Rider size follows the square root of the balance, the beam tilts by the net, and overdue people look worried. The three heaviest sit on each side and a chip counts the rest. A tap makes the rider hop, rocks the beam and shows who owes what with a link. Empty sides offer a dashed seat that opens the right form. The sky is orchid from 6:00 to 18:00 and deep violet at night, with the sun or moon placed by the hour.
- **Throw a note** (`Toss.tsx`, `TossSheets.tsx`): on the home screen four notes stick out of a stitched pocket. Drag or flick one onto a person, Kharcha, Gullak or Naya, or tap the note and then the place. The record is written when the note lands, two notes on the same person within four seconds are one record, and paying back stops at zero. “Maine diye / Mujhe mile” turns the direction round and swaps Kharcha for Kamai. Reason, due date, day and pocket are taps on a note that is already written. Names and amounts stand under every rider, and a late one is mango.
- **One plain line** (`WriteSheet.tsx`, `domain/line.ts`): “Ali ko 500 diye” in Roman Urdu, Urdu or English. It is read on the device, shown back before saving, and asks when two people share a name. The four full forms stay below it.
- **Gullak** is an ordinary account marked `gullak`, so savings, a committee or a business keep exact balances and never pay for a note. **Kamai** is the optional `inc` list. Neither needs a database change: accounts keep extra fields and unknown top-level lists travel in the cloud metadata.
- The home scene speaks Roman Urdu. The other screens follow in the next part.
- **Pockets** (`Pocket.tsx`): accounts are stitched pockets coloured by type. A note shows only when the balance is above zero. Three or more accounts slide sideways rather than shrinking.
- **Payback path** (`PaybackPath.tsx`): the person walks toward a flag. Their position is the share paid back since the last clean slate (`paybackPath`).
- **Spending bars** (`SpendingBars.tsx`): bars start at zero and open their month on tap. The line above compares a month in progress with the same days of the month before, never with a full month.
- **Add** (`App.tsx`, `Picks.tsx`): four coloured actions, then faces, category pictures and account chips instead of dropdowns. Every picker is a native radio group. Date and note fold away; the draft still survives a failed save.
- **Hisaab barabar!** (`Party.tsx`): the one big celebration, only when a balance reaches zero. It never takes input. The toast carries the message and Undo.
- Colour carries one meaning in records: mint for what others owe you, pink for what you owe.
- Characters drop onto the beam once per visit. Everything else moves only after a tap or a changed balance, with transform and opacity. Reduced motion removes all of it, including confetti, and keeps the final state.
- Amounts always show the final exact value and shrink to fit one line instead of breaking.

### Text and motion tokens

`accentInk` is the accessible text purple (`#6231D6` light, `#B99FFF` dark); `orchid` remains the illustration/chart purple. Small financial text uses `getT` and `oweT`, with a slightly darker light-theme payable shade. Ink, muted, financial and accent text are checked at 4.5:1 on background, card and soft surfaces in both themes.

The full variable font is also available as WOFF2 (205,224 bytes versus the 408,496-byte source TTF). The browser uses WOFF2 and the offline cache includes it. Keep the source font and OFL license for reproducibility.

The interactive `design-review/` uses sample data only. The real React/TypeScript app is developed separately in `frontend/` until behavior and data compatibility pass. Never mistake preview states for verified backend behavior.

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
