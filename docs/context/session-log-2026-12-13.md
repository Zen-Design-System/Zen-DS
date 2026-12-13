# Session log 2026-12-13

## Studio: brands from Project settings (Bug, S)

User: "vẫn không có chỗ đổi mode brand" (after #482). With one brand, General › Brand (`brands.length > 1`), the
Screen's Apply variable mode › Base Colors (Project) (`options > 1`) and the Color tab's brand line were all hidden;
the only way to add a brand was the + after the modes in Variables › Base Colors (Project).
- ProjectSetup.tsx: General › Brand shown for every project (Pages show select) with a + Add brand action
  (`addBrand`, saved at once, the page's draft kept; disabled at MAX_BRANDS). The Color tab's "Colors of …" line is a
  Brand select (several brands) that reopens the page for that brand on Color (Setup `group`); locked while changes
  wait for Save. project.css: the unused `.studio-project-setup__brand` rule removed.
- E2E FW-322 walks Add brand → Pages show → Save → canvas data-brand, Color › Brand,
  the Screen's picker listing it.
- Gate 1 failed at the Studio words check: "its colours" in the Add brand toast (US spelling in Studio UI). Fixed, and
  the same word in Brand's ⓘ, which the check did not scan: words.selftest.mjs now reads `more`, `note` and `helpText`
  as UI strings too (2322 → 2350 strings, no other hit).
- Gate 2 (`--isolated --keep-going`, scope taken from the branch by the #485 worktree fallback): ✓ PASS, Studio E2E
  485 works · 0 broken (FW-322 works), report `.qa/reports/2026-12-13T11-16-00-92715053.md`. `npm run build` ✓.
  Screenshots (General with one brand, Pages show with Brand 2, Color › Brand) sent to the user.

## Studio: Brand in the Page panel (S)

User, with a screenshot of the Page panel (Project · Variables · Local styles · Preview modes): "ý là phần switch
nhanh ở thanh pros bên phải giống figma".
- PagePanel.tsx: `PageBrand`, a Brand select under Project for a page whose project uses its theme. Picking saves
  `project.brand` (`showBrand`, as General › Brand and Variables › Show on the project's pages); its + Add brand adds one
  (`addBrand`). Off for viewers and shared projects.
- E2E FW-323: Sunset → project.json brand b2 + canvas data-brand · + Add brand · back to the project's brand.
- Merged main 9ddab900 (#486) in; conflicts (CHANGELOG, session log, figma.mjs rows, matrix) kept both sides.
  FW-318/319/322/323 alone 4/4; gate (`--isolated --keep-going`, branch scope) ✓ PASS, Studio E2E 485 works · 0
  broken, report `.qa/reports/2026-12-13T12-30-33-92715053.md`. Screenshots of the Page panel sent to the user.

## Micro-interactions C + D (worktree micro-interactions-cd)

- User 12-13: decisions 2 and 4 yes, 1 and 3 changed → Motion/Ease/Spring token (motion.json), used by slide.ts
  (Tabs/Segmented), the Toggle thumb and press release; Segmented label delay dropped.
- C: :active scale on IconButton, Chip, BottomNavigation item (97%), interactive Card (99%), Slider thumb 115%; press
  XFast Standard, release Base Spring via --zen-press-duration/-ease. DockIcon is not pressable: skipped.
- D: BadgeCounter data-changed + key (rise 4px), Rating data-picked (pop 15%), Chip selected × mark-in, IconButton
  icon swap data-changed + key (fade/grow). React + Vue. New tests/interaction/micro-interactions.test.tsx (3/3).
- Storybook :6117 sampled: rating 1.15 at 80ms; press 80ms Standard / release 200ms Spring; tabs/segmented/toggle spring.
- E (user 12-13 "làm luôn đợt E"): ProgressBar fill = full-width + scaleX(--zen-progress-bar-value), origin start (RTL
  right), zen-allow-motion-layout removed; geometry test LTR/RTL. Sidebar: user picked option A (keep width); no flag
  added because behaviour.mjs settle() already finishes every running animation; exception comment updated.
## Studio: ⌥-drag copies in free frames (S)

User: "chưa giữ option để kéo copy như Figma được". ⌥ copied in auto layout, frames on the board and loose layers, but
a drag inside a frame without auto layout (FloatMove: a floating layer, a layer in flow via pinFlow, a group of floating
layers) only wrote X / Y: `dropFloat` and the group's `writeMoves` never read `current.copy`.
- Server: `duplicateElement` takes `place` (insets set / added / removed on the copy: px, a token step, null), many
  `duplicate` takes `placeByLoc`; one edit. Selftests in slots + arrange.
- drag.ts: ⌥ at the drop → `duplicateSelection(target, { place })` (⌘D's repeat offset then repeats the drag), the
  group → `copyLayersAt` (multi.ts), a layer in flow → moveTo copy with `at` (floats, the others stay in flow).
  While ⌥ is held a stand-in (`data-studio-drag-ghost`, no layer attributes) moves and the original stays (`movedOf`).
- pinFlow.ts `pinFrameOf` gave the Screen's raw data-zen-src (a short id `…:@id`), which parseSrc reads as null:
  `pinAndPlace` and the copy returned false silently, so a drag of a layer in flow in a Screen (no layout root) wrote
  nothing, ⌥ or not (FW-312 covers a Box). Now `srcAttr()`.
- E2E FW-324 (one shape with a mid-drag stand-in check, two shapes with pins, a layer in flow ⌥ and plain); test
  slips on the way: a right/bottom pin needs constraintX/Y, Playwright `mouse.click` takes no `modifiers` (hold Shift
  with keyboard.down), measure the layer again once selected. Related rows 14/14; gate (`--isolated --keep-going`,
  branch scope) ✓ PASS, Studio E2E 485 works · 0 broken, report `.qa/reports/2026-12-13T14-57-58-92715053.md`.
- Gate slip found on the way: after that PASS, two md lines re-ran the whole branch (the #485 worktree fallback took
  every branch file again; the ledger had no entries for them). run.mjs `branchFiles` now leaves out a file a passing
  full run listed (files / aux) and not modified after it started; the note says how many. Re-run: 1 file (run.mjs),
  12 left out, ✓ PASS (`.qa/reports/2026-12-13T15-48-08-92715053.md`).

