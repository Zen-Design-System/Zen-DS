# Session log 2026-11-29

## Code view P4, Vue wave 3 (tier L, branch zen/feat/vue-w3-20261129)

P4 was approved through the supervisor on 11-28, and so was merging each P4 PR once its CI is green. W3 branches from
W2's head (13119c7e, PR #442). Details are in `docs/research/code-languages-plan-2026-10-03.md` §13 ("W3").

- **Who did the work:** ten agents, one group of heavy folders each, all in this worktree. They ran Node only and
  made no commits. This session integrated their work, one agent reviewed it, and one agent extended the emitter.
- **Result:** 181 components and 4,140 cases match React: W1 41/41, W2 42/42, W3 97/97. ColorField waits for
  ColorSwatch and ColorPicker, which are in no wave. Thirteen folders are in no wave at all. Whether a W4 comes
  before publishing is now a P2 question for the user in `BACKLOG-user-and-later.md`.
- **Ported from W2's list:** `toastPlacement`, `hint`, AiChatBubble `actions`, AiChatBlock `suggestions`,
  TopNavigation `titleMenu`, an action's `menu`, and Segmented's switch to chips.
- **Fixed while integrating:**
  - **Harness:**
    - An id embedded in another attribute now counts as generated.
    - A React alias takes its component's API (PopoverBulkAction*).
    - StepperStep is a typed child that renders nothing, like BottomNavigationItem.
    - The pointer now parks above a modal's scrim, but not on an inert page.
  - **Vue:**
    - EmptyState reads the card's heading level at render.
    - SidePanel's exit time follows `type`.
    - DateField opens DatePicker on desktop and DatePickerSheet on a phone.
    - PageHeader on a phone shows Back to the parent, as in React.
    - A Menu trigger whose root wraps a button uses that button.
    - TopNavigation actions take `menu`.
    - Table's select editor draws Subtle badges.
    - `characterLimit` takes `false`.
  - **Package:** the Button-only budget had grown to 63.3 KB gz, because the icon tooltip drew TooltipSurface with
    its close X. A new `Tooltip/bubble.ts` brings it back to 36.9 KB gz.
  - **React and Vue:** Chat's reactors panel took the first two words for initials. It now uses the first and last
    name, as Chat does.
- **Review:** the reviewer found two bugs that SSR parity cannot catch. Both are fixed and each has a scenario in
  `scenarios/review.tsx`:
  - A component with a fragment root (IconButton) had a text node as `$el`, so Menu and Popover had no anchor.
  - An inline sheet mounted open started its modal before its panel existed.
- **Emitter:** 346/346 examples whose components are all ported translate, compile and type-check (196 before the
  emitter work). The 196 was too high: a syntax error in one emitted file had stopped vue-tsc's semantic checks
  across the batch.
  - The new rules are listed in the plan.
  - Three examples were rewritten. They render the same as before.
  - vue-tsc 3.3 has a bug with `//` in a component's attribute. The copy vue-tsc checks escapes it.
- **Behaviour parity:** [filled in after the browser run]
- **Checks:**
  - These pass: `vue:check`, `vue:verify-package` (36.9 KB gz JS, 99.0 KB gz CSS), `tsc`, `examples:check`
    (505/505), `guidelines:check` and `npm run build`.
  - Gate: [filled in after the run]
- **Left for the user:**
  - React's DatePicker day grid has no arrow keys. An APG grid would be a new feature, so it needs approval.
  - The W4 question above.
