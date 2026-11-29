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

## GitHub Pages trial link (tier M, branch zen/ci/github-pages-preview-20261129)

User via Giám sát (11-29): a trial link for the docs and Zen Studio on GitHub Pages, rebuilt after every merge to main.
- `.github/workflows/pages.yml`: push to main + workflow_dispatch, concurrency `pages` (no cancel mid-deploy), pages
  write + id-token write + contents read; checkout v7.0.1, setup-node v7.1.0, upload-pages-artifact v5.0.0,
  deploy-pages v5.0.1, all pinned by SHA. One build step, `node tools/pages/build.mjs --base=/Zen-DS/`.
- `tools/pages/build.mjs` (`npm run pages:build`): runs `vite build` twice into `dist-pages/`.
  - Docs at `/Zen-DS/` with `VITE_ZEN_UI=classic` (`src/main.tsx` pickUi).
  - Studio at `/Zen-DS/studio/`.
  - Writes `404.html`: a path under the Studio, or `studio.html`, goes to the Studio; any other path goes to the docs. The query and hash are kept, and it never redirects to its own address.
  - Build time ~4 s, site 72 MB.
- Routing: PlatformApp, StudioApp and activeProject write `?page=` on the current `pathname`, so they already work under
  any base; nothing to change at PlatformApp.tsx:323.
  - The built HTML, CSS, fonts, images and pathkit's wasm all load from `/Zen-DS/…`.
  - `/docs/…` strings are `import.meta.glob` keys, not URLs.
  - `/ai-ui/*` and `/__zen-studio` are dev-server endpoints that a build already skips or handles as "off".
- Studio, the safe choice: no seat door (HOSTED off: with the collections missing it would show "Zen Studio isn't ready yet" to everyone).
  - `VITE_STUDIO_SHARING=off` (`collab/collabStore.ts` SHARING): refreshCollab sets "unavailable" without a request, and the top bar has no Share.
  - Open on phone now shows on the dev server only (`OpenOnPhone`, top bar and Play), since a build has no Studio server to hand the page to.
- Sign-in: AuthGate unchanged.
  - The live PocketBase answers CORS `*` for `https://zen-design-system.github.io` (preflight on /api/realtime: 204), and Google is enabled.
  - The SDK's redirect_uri is the instance's own `/api/oauth2-redirect`, so the popup flow does not depend on the page's origin. Read-only probes only.
- Checks:
  - Playwright (GO 14:08) on `vite preview` under /Zen-DS/ plus a GitHub Pages stand-in (missing paths answer 404.html with 404): 14/14.
    - Docs: `?page=button` and the nav stay on /Zen-DS/, and Back works.
    - The Studio renders at /Zen-DS/studio/ with no Share, no Open on phone and no request to `studio_*`.
    - No failed asset and no page error.
    - The 4 deep or old paths land on their app.
    - In docs and Studio, the Google popup opens with the instance's redirect_uri (closed right away, no sign-in).
  - tsc, studio:selftest, usage:check and style:check pass.
  - Gate `--isolated --files=… --pages=overviews,button,app-shell` (scoped, as Giám sát agreed, since PlatformApp did not change).
    - Static, audit 1512/390/320 (0 errors), dark and behaviour pass.
    - Studio E2E ran on a loaded machine (load ~7): I-38 and B-02 timed out, and 112 rows were not run (shards 1–2 hit their 30-min budget).
    - Re-runs: I-38 and B-02 alone with --no-retry, 2/2; the 112 rows, 112/112 with no retry.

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

## Giám sát: the gate runs icons:check (XS)

- Why: #445 (Vue W3) reached CI with eight `model.ts` files that name built-in icons without `import "../Icon/core"`.
  Only CI ran `icons:check`. The user approved adding it to the gate (2026-11-29).
- Change: `tools/qa/run.mjs` runs `scripts/check-icons.mjs` as the static step "Icons" on every run (0.9 s).
- Checked: `node tools/qa/selftest.mjs` 43/43; the check exits 0 on main and 1 with the ✗ line when Table/model.ts loses
  its core import (restored after).

## Popover searches: no focus ring (tier S, Bug session)

User: "tất cả các search trong popover (update cả library gốc của Zen) đều bỏ focus ring". Branch
`zen/fix/popover-search-no-ring-20261129`, from main 70d550fb. It reverses 2026-11-02 ("Thêm focus ring cho ô Search
trong Popover"), which had added Search/Default's 3px Focus/Neutral/Subtle ring.

- **`Search/search.css`.** `Search variant="popover"` Focused/Typing keep Figma's 1px Input/Border/Popover-Search and
  draw `box-shadow: none` (Figma Search/Popover 1604:27401 has no ring). This covers every Popover `search`
  (SelectField, Chip and Menu `popoverSearch`, Studio's icon picker), Studio's Quick insert and Sidebar sub-menus.
- **`edit/quick/QuickActions.tsx`.** Quick actions' search is `variant="popover"`, as Quick insert's.
- Searches on pages and in panels keep Search/Default's ring.
- The rule carries `zen-allow-focus-ring: …` (AGENTS §B: a dropped ring needs a replacement or a reason): the user's
  decision, Figma's caret-only Search/Popover. usage:check and style:check pass.
- **Gate `npm run qa -- --isolated --files=…` PASS:** Figma contracts Search 2/2, Vitest 97/97, audit 1512/390/320 + dark 0,
  behaviour 0 (no focus warning: nothing to baseline), Studio E2E 478 works · 0 broken (B-41 on retry). Contact sheets
  search 390/1512 unchanged (searches at rest).

## Code view P4, Vue wave 4 (tier L, branch zen/feat/vue-w4-20261129, for 0.2.0)

The user decided through the supervisor: "Phát hành sau W3, W4 cho 0.2.0". 0.1.0 (waves 1–3) was published on 11-29
(tag `vue-v0.1.0`). The user approved the 0.2.0 version in this session ("Yes, bump to 0.2.0"). Details are in plan §13,
"W4 as built".
- **Who did the work:** seven porting agents, then one emitter agent and one reviewer. This session integrated their
  work.
  - The supervisor asked that each agent take at most 3 components, so ColorField got an agent of its own.
  - Calendar, Schedule and Timeline each kept one agent, because each is one folder whose parts belong together.
- **Result:** 231 components match React: W1 41, W2 42, W3 98 and W4 49.
  - The emitter now translates 497/497 all-ported examples, up from 346. Only the 8 `ai-ui` examples wait.
  - React was unchanged by every move (snapshot compare).
- **Fixed while integrating:**
  - CI on #445 failed `icons:check` on 8 W3 `model.ts` files. They got the core icon import in commit 65b462cd on W3.
    It was built from a scratch copy and written with git plumbing, so W4's checkout, where agents were working, was
    not touched. Voice's model got the same import in W4.
  - The harness reads a generated id inside a radio `name`, and reads every name of an `export type { … }` list.
  - Part props: ScheduleResource and TimelineMarker pass their avatar and icon props through by name again.
- **Review:**
  - Vue's Gantt scroll watch is fixed.
  - SliderField's refocus after a blur is fixed in React and Vue, with a CHANGELOG line and a test.
  - A controlled ScheduleSlot now restores its radio group (`_shared/radio-group.ts`).
- **Checks:** these pass: `vue:check`, `tsc`, `examples:check` (505/505), `icons:check`, `guidelines:check` and
  `studio:selftest`.
  - Behaviour tests: the first full `npm test` failed 9 of 1,610. All are fixed, and the re-run is green.
    - The new SliderField test used Ctrl+A, which does not select all on macOS.
    - The DashboardHeader playground did not import Search, and the Calendar playground did not import `CalendarView`.
    - The language picker now reads "React and Vue are available".
    - A W3 port bug: Vue's controlled SelectField wrote a `selected=""` attribute (Vue #6007), which React leaves
      off. Vue now sets the select's `value` property after the render.
    - A ColorField scenario clicked an outside target that the open picker covered.
  - Gate (`--isolated`, the 68 UI files W4 changes, plus the calendar, schedule, timeline and other pages) PASS on
    11-29:
    - Vitest 99/99, 23 Figma contract suites, Studio E2E 479 works and 0 broken, Icons and Studio self-tests.
    - Audit at 1512, 390 and 320, and dark mode: 0 errors. The 12 contact sheets show nothing wrong.
    - One new focus warning on the popover page's Search. It comes from #449 (merged from main), so it was reported to
      the supervisor for its owner.

## Unknown icon names: Constrain proportions, Duplicate, and the checks that missed them (tier S, Bug session)

User: "Chỗ này không hiện icon?" (a screenshot of the Inspector's Constrain proportions tooltip over an empty pink
button). Branch `zen/fix/unknown-icon-names-20261129`, from main 70d550fb.

- **Cause.** `inspector/SizingSection.tsx` drew `icon={locked ? "icon-link-03-line" : "icon-link-broken-01-line"}`;
  icon-link-03 does not exist (01, 02 do). TypeScript took it (`icon` is `IconName | ReactNode`), and the harness's
  `icon/unknown-name` read only `icon="…"`, not names inside an expression.
- **Fixed:** `icon-link-01-line` (the pair of link-broken-01); `slots/dataSlots.ts` Duplicate `icon-copy-01-line` →
  `icon-copy-line`; an E2E page's `icon-shopping-cart-01-line` → `icon-shopping-cart-line` (e2e/scenarios/figma.mjs).
- **Every mistake becomes a rule.**
  - `tools/usage-guard/check-usage.mjs` `literalIconNames` also reads quoted names inside an icon prop's `{…}`;
    fixtures: bad.tsx expects the ternary with icon-link-03, good.tsx has the fixed one. `usage:selftest` ✓ (264 rules).
  - `scripts/check-icons.mjs` (`npm run icons:check`): every quoted `icon-…-line|solid` name outside comments in `src/`
    and `tools/studio/` exists (generated files, stories, selftests and fixtures left out). On main it lists the three
    above; on the branch 0.
- **Gate (GO 18:11) FAIL on time only:** static ✓ (usage self-test, Icons, Studio selftests, TS); Studio E2E took 7938 s at
  load ~6: PT-07 timed out (30 s), 95 rows not run (budget). PT-07 alone --no-retry timed out again; `qa --failed` had
  nothing to check (edits are per session). The prototype group once (GO 20:42): 66 works · 0 broken, PT-07 included.
  Still to run: library, instance, starters (47 rows, budget only).
- Rest of the gate (GO 22:19): library, instance and starters once: 58 works · 1 broken (SP-13 timed out at load ~12);
  SP-13 alone --no-retry works (20 s). Every gate row has now run.

## `@zen-ds/vue` 0.2.0 published

#450 (W4) merged at 22:48, at main 863d2643. The user said "đẩy tag vue-v0.2.0" in the supervisor's chat, and the
supervisor pushed the annotated tag `vue-v0.2.0` at 22:50. Release run 46280690222 passed `vue:check` and
`vue:verify-package`, and its log shows `+ @zen-ds/vue@0.2.0` (22:53). This entry, the CHANGELOG line and HANDOFF now
say 0.2.0 is published.

## Baseline: the popover search's caret-only focus (tier XS, Bug session)

W4's gate (with the popover page) met a new behaviour warning after #449: `[focus] popover@1512 Popover:
input[type=search] "Search": text field shows no focus indicator besides the caret`. #449's own gate ran no popover
page. It is the user's decision ("tất cả các search trong popover … đều bỏ focus ring"; memory: baseline it, never
re-add the ring), so `node tools/platform-audit/behaviour.mjs --pages=popover --checks=focus --baseline-update
--isolated` (Giám sát's GO 22:19) added that one key to `tools/platform-audit/behaviour-baseline.json` (it held none).

## Free drags in a frame without auto layout (tier M, Bug session)

User: "Khi frame không có auto layout tôi k di chuyển các element bên trong tự do như figma được?" (a drawn Frame 1
holding a Box with a Button in it). Branch `zen/fix/studio-free-frame-drag-20261129`, from main 70d550fb; E2E FW-312
(Giám sát).

- **Cause.** `edit/freeBlock.ts` calls a Box a frame without auto layout only when all its layers float (or it has none).
  The Box held its Button in flow (no X / Y), so `floatOf` (edit/drag.ts) gave no float move and the drag only
  reordered: one layer, nothing moved. In Figma every layer of such a frame sits at X / Y.
- **Fix.**
  - `edit/pinFlow.ts` (new): `pinFrameOf(host)` is the Box (not a layer's own floating Box) or Screen without a layout root
    that a flow layer sits in; `pinAndPlace` writes the frame once (`relayoutCode` + `replaceElement`, one ⌘Z): each
    flow layer floats where it shows (a flow-sized one keeps its size, Fill → Fixed), the dragged one at the drop, the
    floating ones stay; the moved layer stays selected.
  - `edit/autoLayoutPlan.ts`: `pinPlan`, sharing `removePlan`'s placement (`placed`).
  - `edit/drag.ts`: a press on such a layer starts the float move (`pinMoveOf`: smart guides on the frame and its
    other layers); the drop calls `pinAndPlace`. Stack and Grid layers reorder as before.
- **Tests.** relayout selftest (11): a Box's Button at the drop, its fill Stack pinned with its width, its floating Shape
  unchanged. Studio E2E FW-312 (builder group).
- Met on FW-312's first run (GO 22:19): the pinned Text took `width={1440}`, ⌥⇧A's "stretched across the content box ="
  fill" test (right in a Stack) read a block in flow as filled. Pinning keeps a size only when written `"fill"`; a Text
  floats at its own size. FW-312 then works: Button X 180 Y 50, Text pinned at 0, 40, one ⌘Z, the Stack reorders.
- **Gate `npm run qa -- --isolated --files=…` PASS** (GO 22:19): static ✓ (Icons, Studio selftests, TS), Studio E2E 480 works ·
  0 broken (B-42, BP-14 on retry), FW-312 included.

## Selection labels only while ⌥ is held (tier S, Bug session)

User: "Bỏ các badge kích thước và tên element khi chọn cho đỡ rối" (a screenshot: the "Button" tag over the frame's
title, "127 × 40" under it), then "chỉ hiện khi giữ option". Branch `zen/fix/studio-selection-labels-alt-20261129`, from
main 70d550fb.

- `select/SelectionLayer.tsx`: `useOptionHeld` (keydown / keyup on the window, a blur lets go) sets `data-option` on
  `.studio-selection`.
- `select/select.css`: without it, the selection and hover name tags (`.studio-selection__outline > .studio-selection__tag`)
  and the size pill (`.studio-resize__pill`, except while a resize drags) are `visibility: hidden`. They keep their
  box and text: the pill still measures its width, and the E2E rows that read them still do.
- `position/ConstraintLayer.tsx`: its pills avoid only the labels that show.
- **E2E FW-313** (new, builder group): after a click no tag and no pill; ⌥ held shows both; let go hides them; dragging
  the right handle shows the live size.
- **Gate `npm run qa -- --isolated --files=…` PASS** (GO 22:19): static ✓, Studio E2E 480 works · 0 broken (NO-13 on retry),
  FW-313 included (and alone first: click no tag / no pill, ⌥ both, let go hidden, resize live size).

## Timeline re-sync with Figma (tier M, branch zen/fix/timeline-figma-sync-20261129)

User: "Update thêm các component Timeline từ figma" → picked "Đồng bộ lại 8 set". ❖ Timeline 16121:9 still has the same
8 sets as #198 (no new set in the file or the published library). Evidence:

| Set | How | Result |
| --- | --- | --- |
| Marker 16130:55, Item 16131:1090 | new suites | 152/152, 292/292 match |
| Gantt-Bar 16130:77 | new suite | title x 8 vs Figma 10: the 2px rule takes layout space → `border-left` instead of an inset shadow |
| Gantt-Label 16130:90 | new suite | chevron 24 vs 20 (Element-Size/Popular/Base) → Icon `size="base"` |
| Milestone 16130:147 | new suite | 768/768 match |
| Activity, Milestones, Gantt | read-only dump | Gantt Device=Mobile has Assignee=false in the 128px column → code drops the assignee on phones; rest matches |

Contract `docs/figma-contracts/timeline.json` (mcp-capture, 5 sets, 30 variants); `contracts.lock.json` gained only these
sets (main's lock is stale for Input-Conditions / Metric-Trend: left alone). Vue W4 (#450) merged first: merged main
here (580f1a24, no rebase), chevron and phone assignee mirrored in platforms/vue (CSS is shared). tsc, vue:check,
vue:parity Gantt/Bar/Label 53/53, icons:check, guidelines:check, studio:selftest ✓. nested-paths needed one ALLOWED
(TimelineItem Avatar: the Marker's Type=Avatar layer, which Item's own variants never show).
Merged main fc2da450 (GO 00:36). The gate first had no recorded edits (session restarted) → `--files=` the branch's
Timeline files; the AI UI catalog was stale (8 Timeline components are `verified` once they have a contract) →
`ai-ui:build`. **Gate `npm run qa -- --isolated --files=…` PASS**: all Figma suites (Gantt-Bar with the border), Vitest
96/96, audit 1512/390/320 + dark + behaviour 0 errors, Studio E2E 480 works · 0 broken (B-43 on retry); sheets OK.

## Component page: ChatComposer's Chat-Control at its Figma width (tier XS, Bug session)

User: a screenshot of ChatComposer's component page, set Chat-Control (Desktop · Mobile): the field a thin grey sliver,
the emoji and like icons on top of each other, "lỗi". Branch `zen/fix/studio-chat-control-board-width-20261129`, from
main 0128ceb1.

- **Cause.** `mainComponent/MainComponentFrame.tsx` Stage gives a set that fills its container a width only when its
  root collapses under 2px (`FILL_FALLBACK` 360) or the set is listed (`FIXED_WIDTHS`). ChatComposer fills its container,
  but its icon buttons keep its root wider than 2px, so its max-content cell squeezed the field.
- **Fix.** `FIXED_WIDTHS["Chat-Control"]`: 390 on Mobile, 596 on Desktop, read from Figma 6182:56819 (Device=Mobile 390,
  Device=Desktop 596; component-widths.json lists the Mobile 390).
