# Session log 2026-11-29

## Studio selftest after Vue W2 (tier S, branch zen/fix/vue-w2-studio-selftest-20261129)

The supervisor found that `npm run studio:selftest` failed on main after #442. The gate runs that suite only when Studio
files change, and CI does not run it at all.
- **Palette selftest:** Accordion's content class moved to `Accordion/model.ts`, so the selftest now reads that file too.
  The MAX_ACTIONS check now looks for `TOP_NAVIGATION_MAX_ACTIONS = 3` in `TopNavigation/model.ts`.
- **Part props:** two props were no longer passed through in a form the generator recognises, which would have dropped
  MetricCard → Card.spacing and Segmented → SegmentedItem.disabled from the Inspector. They are passed through again:
  - MetricCard passes `spacing ?? defaultSpacing`; the model now returns only the default.
  - Segmented passes `disabled || segmentedOptionDisabled(option)`; the helper now reads only the option.
  - Vue does the same. `partProps.generated.ts` is unchanged.
- **Checks:** these pass: `studio:selftest`, `tsc`, `vue:check` and `guidelines:check`.

## Code view P4, Vue wave 3 (tier L, branch zen/feat/vue-w3-20261129)

P4 was approved through the supervisor on 11-28, and so was merging each P4 PR once its CI is green. W3 branches from
W2's head (13119c7e, PR #442). Details are in `docs/research/code-languages-plan-2026-10-03.md` §13 ("W3").

- **Who did the work:** ten agents, one group of heavy folders each, all in this worktree. They ran Node only and
  made no commits. This session integrated their work, one agent reviewed it, and one agent extended the emitter.
- **Result:** 181 components and 4,140 cases match React: W1 41/41, W2 42/42, W3 97/97. ColorField waits for
  ColorSwatch and ColorPicker, which are in no wave. The user decided, through the supervisor: "Phát hành sau W3, W4
  cho 0.2.0". So 0.1.0 is W1–W3, and the 13 folders in no wave become W4, which this session does next for 0.2.0.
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
  - **Studio selftest:** after merging main and #443, it found two more breaks caused by W3's moves to `model.ts`:
    - The palette check now reads `modalFormLayouts` from `Dialog/model.ts`.
    - Chip passes `usedPhoto ?? photoSrc` to its Avatar, so Studio's part props keep Chip → Avatar.src.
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
- **Behaviour parity:** `tests/vue-behaviour` has 96 scenarios, 71 of them new in W3, covering overlays, fields,
  charts, chat, table and shell. Each one hovers, waits, clicks and types, and finds portalled layers. All 96 are equal
  in React and Vue at every step.
- **Code view playgrounds:** Dialog and Tooltip now translate to Vue. This exposed two slips in their React snippets:
  - Dialog's handler was named `confirm`, which in a template is `window.confirm`. It is now `confirmAction`.
  - Tooltip's snippet drew an `<Icon>` it never imported. It now passes the icon name.

  The emitter now casts `event.target` in onChange and onInput handlers to the element. The language picker test now
  waits on SliderField (W4) instead of Chip.
- **The first gate's findings:**
  - The usage guard flagged `overrides` on ColorField's InputField. `readTag` skipped `//` comments only inside an
    expression, so the apostrophe in a comment between attributes ("a caller's own values win") opened a string. That
    string swallowed code up to text that read as `overrides`. W3's moves had shifted which text got swallowed.
    Comments are now skipped anywhere in a tag, and a clean fixture covers this case.
  - FunnelChart's `stage.count` read as a count. It is now `value`, as in the other charts.
- **User-reported UI (11-29), on main before W3:**
  - Square white corners showed over the PlatformPhone bezel. A blurred Top Navigation's backdrop-filter escaped the
    screen's rounded `clip-path` in Chromium. The bezel now paints above the screen, and the fit isolates so it stays
    below the docs bars.
  - On a phone, description-list/load-details-in-a-panel stacked the desktop header: brand, title, button, Tabs, and
    filter chips that wrapped. Under 1024 the AppShell now draws its phone parts: a Top Navigation with New project,
    notifications and the account, and the places in a Bottom Navigation. The chips scroll in one row.
- **Checks:**
  - These pass: `vue:check`, `vue:verify-package` (36.9 KB gz JS, 99.0 KB gz CSS), `tsc`, `examples:check`
    (505/505), `guidelines:check` and `npm run build`.
  - Gate (`--isolated`, the 92 UI files W3 changes, 31 pages with segmented, description-list, app-shell,
    top-navigation and bottom-navigation added for the phone frame): PASS on 11-29.
    - Vitest full suite 99/99, all Figma contracts, `studio:selftest` run by hand.
    - Audit at 1512, 390 and 320 on 4 shards, dark mode and behaviour: 0 new errors.
    - The 12 contact sheets show nothing wrong. The phone frame corners are round, and the Projects example has its
      phone layout.
    - The first gate's two Vitest failures (the playground and InlineMessage scenarios) did not come back in a full
      `npm test` (1,543 tests) or in this gate.
- **Left for the user:** React's DatePicker day grid has no arrow keys. An APG grid would be a new feature, so it
  needs approval.

## Giám sát: the gate runs the Studio self-tests for component edits (XS)

- Why: #442 (Vue W2) moved component logic into `model.ts` files. `npm run studio:selftest` then failed on main
  (palette.selftest read the old files; part-props-build --check would have dropped MetricCard→Card.spacing and
  Segmented→SegmentedItem.disabled). The gate skipped the self-tests because no Studio file changed, and CI does not
  run them. #443 fixed the tests; the user approved widening the gate (2026-11-29).
- Change: `tools/qa/run.mjs` counts a component source (`uiKind === "component"`) as Studio scope.
- Checked: `node tools/qa/selftest.mjs` 43/43; the scope predicate on 8 sample paths (component tsx/ts/css in, stories,
  examples and tokens out).

## Project settings: swatches in every colour popover (tier S, Bug session)

User: "các phần popover chọn các màu trong phần project setting đang thiếu watch màu". Branch
`zen/fix/studio-project-colour-swatches-20261129`, from main 91037df8.

- **Cause.** In Color, a chart sector's Select listed families by name only (the status ramps had dots), and the
  ColorFields (Primary, Neutral Custom, each status) passed no `savedColors`, so ColorPicker drew no Saved row.
- **Fix (`project/ProjectSetup.tsx`).**
  - Sector options lead with `familyDot(family, tone)`: the support token in the slot's tone (solid step 9, soft step
    5); Primary and Neutral from the draft's own palettes (the chrome's brand is not the project's).
  - `savedColors` on every ColorField: the project's Primary, Neutral and status colours first, then Zen's ramps (step 9),
    duplicates dropped.
- **E2E FW-311** (new, shell group): Sector 3's list has a dot on every option; the Primary picker's Saved row has
  ≥ 20 swatches and its Teal sets the Primary.
- **Met in the shot (Giám sát's GO 15:57), fixed at its owner (`ColorPicker/color-picker.css`).** The Saved row was a
  wrapping flex row with `space-between` (Figma's six in 216px), so 20 colours left two swatches at both ends of the last
  row. Now a grid of six `auto` columns, `space-between`: one row looks as before, later rows line up.
  `tests/interaction/color-field.test.tsx`: eight colours, the 7th and 8th under the 1st and 2nd (10/10).
- Measured: Sector 3's list 20 dots / 20 options; the Primary picker's Saved row 20 swatches. FW-311 works. tsc,
  studio:selftest, icons:check, style:check ✓.
- **Gate `npm run qa -- --isolated --files=…` PASS:** static steps, audit 1512/390/320, dark, behaviour 0 findings, Studio E2E
  479 works · 0 broken (DA-08 on retry; B-19, B-42, PT-28, PT-47 loaded twice). Contact sheets color-picker 390/1512:
  six saved colours still spread on one row as Figma.
