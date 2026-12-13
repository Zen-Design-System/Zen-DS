# Micro-interactions research (2026-12-08)

Research only: no code was changed. It answers "research making micro-interactions for the components" and follows
up `motion-transitions-review-2026-10-01.md` (the motion review), whose P1 batch has shipped. Inventory: a script over
`src/components/*/*.css` (transition properties, `:active` rules, keyframes, `--zen-motion-movement` use). Nothing was
run in a browser, and the Figma file was not read (the Figma MCP needs authorising in this session).

## TL;DR

- **The foundation is done.** Motion tokens ship from `tokens/source/motion.json` (xfast 80 · fast 120 · base 200 ·
  slow 280; standard · emphasized · exit · linear; `--zen-motion-movement`), reduced motion keeps fades and zeroes
  movement, and the harness has `motion/token-only`, `motion/no-layout-animation` and `motion/reduced-motion`. Every
  overlay (Dialog, sheets, SidePanel, drawer, Toast, Popover/Menu/Select, Tooltip) enters and leaves.
- **The micro layer is what is missing.** None of the motion review's P2 items has shipped. Tabs, Segmented,
  Checkbox and RadioButton have **no transition at all** (selection, hover and the check mark cut instantly). Press
  feedback is colour/shadow only. Progress and the Sidebar rail still animate `width` under `zen-allow` comments.
- **Proposal:** five small batches, each tier S or M, in order of perceived value per effort:
  A choice controls → B sliding indicators → C press feedback → D value feedback → E the two layout exceptions.
  Batches A, B and E need no design decision; C and D do (section 5).

## 1. What a micro-interaction is here

A micro-interaction is one control answering one action (Saffer: trigger → rules → feedback → loops/modes). In a
design system it is the **feedback** part: the control shows, in ≤ 100 ms, that it heard the input and where the
state went. Rules Zen should hold every micro-interaction to:

| Rule | Why | How in Zen |
|---|---|---|
| Starts at once, finishes fast | Feedback after ~100 ms feels late; a control that animates longer than 200 ms feels slow on repeat | `xfast` (80) for press / mark appear, `fast` (120) for colour, `base` (200) for small movement. Never `slow` on a control |
| Interruptible | Users click again mid-animation (toggle twice, tab-hop) | CSS `transition`, not `@keyframes`, for any state that can flip back; keyframes only for one-shot appear |
| Shows direction | The eye follows from → to (indicator slides, thumb travels) | One moving element per control; the label colour changes in place |
| Never moves layout | Neighbours must not jump; probes and tests must not misclick | `transform` / `opacity` / colours only (`motion/no-layout-animation`) |
| Productive, not playful | Zen is a dashboard/product DS | Standard curve; overshoot only if decision 1 allows it |
| Survives reduced motion | WCAG 2.3.3 covers movement, not fades | Distances and scales × `--zen-motion-movement`; colour and opacity stay |
| Same in Figma | Designers prototype what code does | Interactive-component variants with the same durations (section 6) |

## 2. Inventory today

| Component | Today | Gap |
|---|---|---|
| Tabs (`indicator`) | Selected `::after` 2px bar (`tabs.css:73`); hover fill via `--zen-tab-fill`; no transition | Bar jumps; hover fill and label colour cut |
| Segmented | Selected item paints its own background (`segmented.css:15`); no transition | Thumb jumps; hover cuts |
| Checkbox | Box fill + `Icon` check (`Checkbox.tsx:78`), hover halo `::before`; no transition | Mark and fill appear instantly; halo pops |
| RadioButton | Dot; no transition | Dot appears instantly |
| Toggle | Track colour `fast`, thumb `transform` `base` standard, RM keeps colour | Done (P2-3 for Toggle); spring is decision 1 |
| Button | Colour/border/shadow/colour `fast`; `:active` drops the shadow | No press movement (decision 2) |
| Chip, Input, Card, ListItem, Uploader, Slider | Colour/shadow `fast` | Chip select has no mark motion; Slider thumb does not grow on drag |
| Rating | Colour + `scale(1.08)` on hover `fast`, RM colour only | Fine; select could pop (batch D) |
| Accordion | Chevron rotate + `grid-template-rows` | Fine (accepted technique); content fade is P2-7 |
| Progress | `width` `slow` (`progress.css:18`, zen-allow) | → `scaleX()` (P2-8) |
| Sidebar | Rail `width` + `flex-basis` (`sidebar.css:1`, zen-allow) | → transform (P2-5); known probe flake |
| Link | Underline appears on hover, no transition | Fine (text links should not animate) |
| Stepper, Pagination, Tag, Badge, BadgeCounter, Breadcrumbs, Search | No transitions | Hover colour cuts (low value); count change has no cue |
| `usePresence` | Timer-based `exitMs` (`usePresence.ts:15`), each consumer passes its own number | P2-4 (animationend) still open |

## 3. Proposed micro-interactions

Tokens are named without the `--zen-motion-` prefix. "× M" = multiplied by `--zen-motion-movement`.

### Batch A: choice controls (tier S each, no decision needed)

| Component | Interaction | Spec | Reduced motion |
|---|---|---|---|
| Checkbox | Check / indeterminate appears | Box fill `fast standard`; icon `opacity 0→1` + `scale(calc(1 - .4 × M))→1` at `xfast standard`; uncheck: fill `fast`, icon opacity out `xfast` | Fill and icon fade |
| Checkbox | Hover halo | Halo `opacity 0→1` `fast` (keep `::before` always present, toggle opacity instead of creating it) | Same |
| RadioButton | Dot appears | Dot `scale(0→1)` (× M) + opacity at `xfast standard`; outer ring colour `fast` | Dot fades |
| Tabs, Segmented, Stepper, Pagination, Tag, Search | Hover / selected colour | `background-color`, `color` `fast standard` (same as Button) | Same (colour) |

### Batch B: sliding indicators (tier M, motion review P2-1/P2-2)

| Component | Spec | Notes |
|---|---|---|
| Tabs `indicator` | One `.zen-tabs__indicator` element; `Tabs.tsx` measures the selected tab (`offsetLeft`, `offsetWidth`, ResizeObserver) into `--zen-tabs-indicator-x/-w`; `transform: translateX()` + `scaleX()` at `base standard` | Keep the `::after` for first paint and as the RM fallback; overflow-scrolling tabs and density changes re-measure |
| Segmented | A thumb under the labels, same measuring; labels change colour at `fast` | Primary thumb is `#111` with inverse text: decision 3 |

Shared: a small `useIndicator(listRef, selectedKey)` hook in `_shared` so both use one measurement (and AppShell/
BottomNavigation can adopt it later). Under RM the thumb jumps and colours fade.

### Batch C: press feedback (tier S, needs decision 2)

| Component | Spec |
|---|---|
| IconButton (icon-only Button), DockIcon, interactive Card, Chip, BottomNavigation item | `:active` → `scale(calc(1 - .03 × M))` at `xfast standard`; release at `base standard` |
| Slider thumb | Grows `scale(1 + .15 × M)` while dragged (`:active`), `xfast` |
| Text Button | Unchanged (dense toolbars shimmer when text buttons scale) |

### Batch D: value feedback (tier S each, needs decision 4)

| Component | Interaction | Spec |
|---|---|---|
| BadgeCounter / Badge count | Count changes | Old number fades/slides out 4px × M, new in, `fast`; no motion on first render |
| Rating | Star selected | One-shot `scale(1 → 1.15 → 1)` × M, `base`, on the chosen star only |
| Copy actions (Button with a copied state, where products build it) | Success | Icon crossfade copy → check `fast`, revert after 1.5 s; documented as a pattern, not a new prop |
| Chip (filter) | Selected check appears | Same as Checkbox mark (`xfast`) |

### Batch E: remove the two layout exceptions (tier M, motion review P2-5/P2-8)

| Component | Change |
|---|---|
| Progress | Fill `transform: scaleX(var(--value))`, `transform-origin: inline-start`; drop the `zen-allow-motion-layout` |
| Sidebar rail | Animate the rail with `transform` + `clip-path` and switch the content column once at the end (option B of P2-5), or keep width and expose a settled flag for the probe (option A). Fixes the known behaviour-probe misclick |

### Later (P3, opt-in, not proposed now)

Spring curve via `linear()` for thumb and indicators; list add/remove (`zen-motion-collapse-in/out` from the Toast row
technique) for Table rows, ListItem, Uploader files; View Transitions for Tabs panels; `usePresence` on
`animationend` (P2-4) — worth doing before the list motion, since rows would multiply the hard-coded timers.

## 4. How each batch is checked

- Tier per AGENTS.md §C: A, C, D items are **S** (one component each, spec card for the changed elements); B and E
  are **M** (variant behaviour across 1–3 components + their suites).
- `npm run qa` scoped to the components. The audit and tests freeze animations, so screenshots stay static: motion
  needs an extra check per batch, either a short Playwright trace with animations on, or a manual look in Storybook
  with reduced motion on and off.
- Harness: no new rule is needed; the three motion rules already cover token-only, layout and RM. A new rule (say,
  "a state transition must be a transition, not keyframes") would need the user's approval.
- Docs: each component's guideline gets one line on its motion (`guidelines.source.mjs`), and the Design Tokens
  Motion section gets a "micro-interactions" table built from this file.

## 5. Decisions for the user

**Answered 2026-12-13 (user):** 1 spring yes (`Motion/Ease/Spring`, `cubic-bezier(0.2, 0, 0, 1.24)`, ~3% overshoot);
2 press scale yes (cards take 99%, a large surface; DockIcon has no press of its own, so nothing to scale); 3 labels
swap as the thumb sets off; 4 value cues yes (Rating pops 15%; the copy cue is any IconButton whose named icon changes).
Batches A (#476) and B (#479) merged 2026-12-12; C + D + E in one change. E (user 12-13): Progress fill → `scaleX()`;
Sidebar rail keeps its width animation (P2-5 option A, the behaviour probe already finishes animations before it clicks).

1. **Spring:** Toggle thumb and Tabs/Segmented indicators on the standard curve (no overshoot), or a subtle spring
   (≤ 3% overshoot) through a `--zen-motion-ease-spring` token?
2. **Press scale:** icon buttons, DockIcon, cards, chips and nav items scale to 97% on press, or stay colour-only?
3. **Segmented Primary:** while the dark thumb slides, labels swap colour when the thumb starts, or when it lands?
4. **Value feedback (batch D):** do counters, Rating and chips get their one-shot cue, or stay still?
5. **Order and scope:** approve batch A + B first (no decisions needed for A; B needs only 3), then C/D after the
   decisions, E alongside?

## 6. Figma counterpart

- Figma variants already hold the states (hover, pressed, selected). The micro-interaction belongs on the
  interactive-component connections between them: *On hover / While pressing / On click → Change to*, Smart animate,
  with the Motion durations (Fast 120 for colour, Base 200 for thumbs/indicators) and a custom bezier equal to
  Standard `0.2, 0, 0, 1`.
- The Figma file has a Motion collection with the durations (code-owned mirror). Figma's newer animation features
  (animation styles, keyframes; skill `figma-use-motion`) might carry the curves as named styles: not verified, since
  the Figma MCP was not authorised in this session.
- Order stays Figma first, then code (memory "Figma first then Studio"): add the connections to the Zen library for a
  batch, then build it.

## 7. Not checked

- The Figma file (no MCP access this session): whether any component already has interactive connections.
- Browser behaviour: everything comes from source; nothing was timed or recorded.
- External references were not re-fetched; values and support notes in the motion review (2026-10-01, §2) still
  apply. `linear()` support in all three engines is from prior knowledge.
- Vue (`@zen-ds/vue`) and native packages: each batch would need porting (skill `zen-ds-port-platform`).
