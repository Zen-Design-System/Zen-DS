# Session log 2026-12-08

## Micro-interactions: research + batch A (S)

User: "Tôi cần nghiên cứu làm các micro interaction cho các component", then "Làm đợt A". Research in
`docs/context/micro-interactions-research-2026-12-08.md` (follows the 2026-10-01 motion review; batches A–E, four open
decisions). Batch A, CSS only, motion tokens only:

- Checkbox: box colours fade (Fast); the icon plays `zen-checkbox-mark-in` (opacity + scale .6 × movement, XFast) when it
  mounts; the hover halo `::before` is always present at opacity 0 and fades; the focus ring reuses it with
  `transition: none`.
- RadioButton: the dot is no longer `display: none` when unchecked but opacity 0 + `scale(1 - movement)`, XFast both ways;
  ring colours and halo as Checkbox. `tools/figma-contract/interactions.mjs` "exactly one dot" now waits for
  `document.getAnimations()` and counts opacity, not display.
- Colour transitions (Fast): Tabs (label colour, indicator `::before` fill, subtle container fill), Segmented item,
  Pagination item, Tag, Stepper item, Input `.zen-input-leading-trailing--interactive` (the Search filter affordance;
  the field itself already faded).
- Known: on blur without hover the halo pseudo goes from ring to halo and fades out over 120ms (6% neutral), accepted.
- Checked: Storybook (private :6116) shows the transitions and `zen-checkbox-mark-in` on click. Gate (`--isolated
  --keep-going`, 16 pages): static, Figma contracts (all suites), platform audit 1512/390/320, dark, behaviour all ✓,
  contact sheets looked at. Vitest ✗ only on load flakes outside this change: `code-languages` "Vue type-checks" (9.4 s
  alone, fails only inside the parallel gate) and once `vue-behaviour/tooltip-toast` (Vue's 600 ms closing-row fallback
  fires before the step-2 snapshot under load); both pass alone (10/10, 4/4 ×3). `npm run build` ✓.

## Micro-interactions batch B: sliding indicators (M)

User: "Làm đợt B" (decisions 1 and 3 left open: took the research's defaults, Standard curve without spring, the new
Segmented label colour lands with the thumb). Branch `zen/feat/micro-interactions-b-20261208`, stacked on batch A (#476).

- `src/components/_shared/slide.ts`: token timing read from the element (`--zen-motion-duration-base`,
  `--zen-motion-ease-standard`, `--zen-motion-movement`), FLIP offset in the element's own CSS px (scaled ancestors such
  as device previews) from the inline-start edge (RTL: right).
- Tabs `slideTabIndicator` (model.ts, web core): WAAPI on the new tab's `::after`, translateX + scaleX (a 2px bar).
  React: layout effect every render keeping the last tab; Vue: onMounted/onUpdated.
- Segmented `slideSegmentedThumb` (model.ts): `data-sliding="measure"` holds backgrounds (transition-property: color;
  the selected label waits Base − Fast), reads the selected segment's computed fill + box-shadow (so every level, the
  overlay ones and the focus ring, travel) into `--zen-segmented-thumb-*`; `run` hides the segment's own fill and draws
  it on `::before`, animated translateX + width (an absolute pseudo: no reflow outside itself; width keeps the pill's
  caps round). Finish: back to `measure`, flush, remove, so nothing fades in again. A quick second pick cancels the first
  (WeakMap per group). Called before revealSelectedSegment (which measures) in React and Vue.
- Checked in Storybook by sampling paused animations: Tabs 2→0 translateX 189px scaleX .864, 200ms Standard; Segmented
  secondary 0→2 thumb white + shadow from −135px / 60px to 0 / 96px, segment transparent under `run`, label delay 80ms;
  cleanup leaves no attribute, inline property or background transition; double pick leaves one animation.
- Gate (`--isolated --keep-going`, tabs + segmented + the _shared representative set): all ✓ — Vitest 123/123 (full
  suite), Figma contracts, audit 1512/390/320, dark, behaviour, Studio E2E 485/485; sheets looked at. `npm run build` ✓.
## Studio: one git repo per project (session "Repo riêng cho mỗi dự án")

- User: "Mỗi dự án nên có repo riêng" → AskUserQuestion: Studio projects; outside Zen-DS; local git first (no GitHub
  token/push); Studio files + runnable app. Spec `docs/research/studio-project-repos-2026-12-08.md`.
- New: `tools/studio/project-repos.mjs` (routes `/pages*` and `/projects*` to Drafts or a project repo, moves pages
  between them, carries photos, migrates `.zen-studio/projects/`, projects root + settings), `project-git.mjs`
  (init, debounced commits, author fallback), `project-app.mjs` (Vite app from `compileReact`), selftest 59 checks
  (in `studio:selftest`); `ProjectsFolder.tsx` on Projects home (folder line + Change folder dialog);
  `GET/POST /projects/root`. `pagesFolder` / `projectsFolder` take `trashDir`; variables-host scans repo pages too.
- Fixed on the way: `compile.mjs` declared `setHistory` for multi-Screen pages without navigation (TS6133 under
  noUnusedLocals); check added to compile.selftest (100).
- Checked: the user's three real projects (copied into the worktree) migrated on a private server (:5187, settings
  via `ZEN_STUDIO_SETTINGS`): 3 repos, 5 pages, fonts, one import commit each; a page write committed
  "Studio: edit Untitled page 3" with the regenerated `src/pages/*.tsx`; the generated apps type-check against the
  library; Projects home walk 1512/390, light/dark, Change folder error shown.
- Gate 1: E2E 484/485, FW-312 broken: it rewrites a page file in Drafts from outside while Studio kept it in a
  project repo, and `list()` preferred the repo's older copy. Fixed: a page in two places shows its newest copy and
  the next save leaves one (selftest 64); `--rows=FW-311,FW-312` 2/2. Gate 2: shard 3 hit its 40-min limit and
  PT-64/FW-295–297 "the Studio did not open" under two parallel gates (load); `--failed` rerun: PASS, E2E 485/485.
- The real migration runs the first time the user's main dev server starts after merge.
## Harness: ListItem only for repeated list data (S)

User: "bổ sung rule cho harness cho List Item. List Item chỉ dùng cho dữ liệu danh sách lặp lại, không tái sử dụng cho
các chủ đích dùng element đơn lẻ".

- `list-item/repeated-data-only` (warn, allow `lone-list-item`) in `check-usage.mjs`, `loneListItemFinding` on
  `cardTree`: reports a ListItem that is not mapped (`count === 1`, no repeating ancestor), has no `List` ancestor and
  has fewer than two rows beside it (ListItem / ToggleListItem siblings, or a mapped sibling) in the same children or
  prop. A component's root row (`function Row() { return <ListItem/> }`) is not judged: it is the row a list maps.
- Fixtures: two `expect:` cases in `bad.tsx` (row as a Card's profile header, the only line of a BottomSheet); two
  clean cases in `good.tsx` (mapped rows in a List, mapped rows in a Stack).
- Guidelines: list-item avoid/do/don't name the rule; card's avoid said "A single line of content → ListItem", now
  "→ Text in the layout (ListItem only for rows of repeated data inside a List)".
- Checks: `usage:selftest` ✓ (265 rules), `usage:check` ✓ (1055 files, 0 findings: nothing in the repo misuses it yet),
  `guidelines:check` ✓, `mcp:selftest` ✓. `npm run qa` had no UI edits to check (tooling only).

## Studio: Variables without a server + several brands per project (Bug, M)

User: "không load được variables" (on the trial link) and "cho phép đổi mode thêm brand cho dự án". AskUserQuestion
answers: the trial link; several brands per project; the brand switches for the whole project and per Screen.

- Variables without the Studio server: `readVariables()` read `/variables` only, so the GitHub Pages build (no server)
  showed "The Studio server did not answer". Without a dev server it now reads `tokens/source/figma/*.json` through
  `import.meta.glob` (lazy chunks, loaded when the window opens) with the server's own `readCollection` and order
  (`scripts/token-sources.mjs`, split out of token-outputs.mjs: no Node imports). Zen's collections are read-only there
  (the footer says so); a project's brands still change.
- Brands (tools/studio/project-theme.mjs): `project.brands` = [{ key, name, colors: { primary, neutral, status, chart } }],
  `brandName` (the theme's brand, the project's name by default), `brand` (the one its pages show). data-brand
  `p-<id>` for the theme's, `p-<id>--<key>` for the others (a project id never holds "--"). `projectCss` writes every
  brand's mode (fonts once); theme.css, the Studio's sheet and Open on phone use it.
- Variables › Base Colors (Project) in a project: one column per brand. Add / Duplicate / Rename / Delete mode and
  "Show on the project's pages" go through the project store (project/projectBrands.ts), never a token file; the shown
  brand has a check. A value cell opens Project settings on that brand: the Color tab edits its colours, the other
  tabs the project's. Project settings › General › Brand picks the shown brand too.
- A Screen's brand: Screen › Apply variable mode lists the project's brands (VariableModesPicker `brands`), writing
  modes={{ brand }}. The colour tokens resolve where data-theme sits, so a Screen with a brand and no theme of its own
  takes its parent's data-theme (runtime.tsx useInheritedTheme, kept in step by a MutationObserver). Only Screens offer
  it: Stack / Grid / Box would need the same in the library. figma-push leaves project brands out of a frame's modes
  (Figma gets projects' modes in a later phase).
- Checks: project-theme selftest 2155 (brands block), studio:selftest, tsc, tokens:check, build; studio:build-check 25 ok (two new steps: Variables read-only, a project brand without the server); gate PASS (Studio E2E 485 works); E2E FW-318 (Variables
  brands) and FW-319 (a Screen's brand).
- Routed to the Timeline session (user wants idle sessions used): drawn frame in a Screen offers Fill without auto
  layout and jumps size; a free frame in a Screen does not move.

## Studio: a frame without auto layout takes Fixed only (Bug's hand-off, tier S)

User, in Bug's chat: "lỗi khi vẽ 1 frame trong 1 screen, dù chưa add auto layout vẫn chọn các resizing filling được và
nó nhảy size không đúng logic". The Frame tool writes `<Box position="absolute" insetLeft insetTop width height>` in a
free Screen. The Inspector's W / H menu still offered Hug contents (a Box has nothing to hug: it collapsed) and Fill
container (100% of the Screen). A double-click on a resize handle wrote `hug` too.

Figma's rule is now in `sizingModel.sizingChoices`:
- Hug only when the layer itself is auto layout, text or a component. A Box or Shape doesn't take it.
- Fill only for a layer in auto layout. A layer at X / Y, or one whose parent is a Box or a Screen, doesn't take it.

`SizingSection` reads this from the DOM (`.zen-box`/`.zen-shape`, `data-position="absolute"`, the parent). The menu items
are disabled with the reason as their hint. A typed "fill" or "hug" sets the status and writes nothing. `planHug`
refuses a Box. Instances (`InstanceSizeGroup`) keep every mode: their Fill wraps a Stack.

**Second report, same area** (Bug, user: "cũng không di chuyển frame tự do bên trong screen được"). `pressLayer`
(edit/drag.ts) started a marquee on the background of any drop container that was not selected and had no child under
the pointer. An empty drawn Box is exactly that, so dragging it drew a marquee. That rule now skips a layer placed
freely: one at X / Y, or one in flow in a frame without auto layout (`pinFrameOf`). The drag reaches floatOf / pinMoveOf,
as Figma moves a nested frame. A page's layout root (the body Stack of a Screen) keeps the marquee.

Checks: the sizingModel selftest passes 113/113 (8 new); `npm run studio:selftest` and tsc pass. New E2E rows FW-320
(Resizing) and FW-321 (drag), ids from Giám sát.
