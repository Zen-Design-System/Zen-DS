# Session log 2026-12-17

## Studio: Create component on a frame of the canvas (S)

User (via Bug): "không tạo component từ frame chính được".
- Cause: a frame drawn with F on the canvas is a `<Screen frame>`, and selecting it gives a frame selection. ⌥⌘K
  (StudioApp) returned at once unless a layer was selected. Quick actions › Create component ran
  `createComponentOfLayers()` on an empty layer list. The frame's right-click menu had no Create component. So nothing
  happened, and no message was shown.
- Fix: `frameToComponent` (builder/frameEdit.ts) replaces the Screen with `<Layer x y>` › `<Component id name>` ›
  `<Box width height surface radius modes clip>`, holding the frame's layers unchanged. The Box takes the frame's
  fill, or Canvas when it has none. It is one `replaceElement` edit and one undo step. Unplaced frames are pinned
  first (joinPin). The new main is selected.
- Entry points: `createComponentOfFrame` and `createComponentOfSelection` (edit/localComponents.ts), used by ⌥⌘K,
  Quick actions and the frame menu. The frame menu shows the item on drawn frames only.
- A device Screen or an Overlay is not converted: it has bars and an app frame. ⌥⌘K now says why.
- Removing the last Screen leaves its `Screen` builder import. This is already true of Delete, and it is harmless.
- E2E: FW-328 covers ⌥⌘K and the right-click menu on a drawn frame (layers stay in place, the main is selected, ⌘Z),
  a frame inside a frame, and a device Screen.
- Checks: FW-328 passes on the fix. With main's StudioApp, commands and CanvasMenu it fails ("Timed out waiting for
  ⌥⌘K: Frame 1 a main component"), which is the user's bug. studio:selftest passes (2569 checks). Gate
  `--isolated --keep-going` PASS (E2E 488 works, 0 broken). Gate catch: the inner-frame locator needed
  `.zen-box[data-position="absolute"]`. `accent-pale` is not a Box surface, so that Box had no `data-surface`.

## Docs display font → ZenDS (tier L: platform.css shell)

- User: use ZenDS[wght] (DINHTUONG-TYPE v0.300 R52b) for the docs' titles and display text and the header banner;
  page header and banner words uppercase.
- `src/assets/fonts/ZenDS/ZenDS-Variable.woff2` (one variable face, wght 100–1000) replaces the five TASA Explorer
  @font-face blocks; the Zen-Platform block's display + heading families are "ZenDS". Banner KAIZ/meta spans take
  the display family (selector outranks their All-Caps class); `.platform-page-header > h1` uppercase.
- Tracking 0 on the uppercase page title and the cover title: Display/3's −1.2px and Figma's −4% (tuned for TASA)
  made the condensed capitals touch (BUTTON's TT, DESIGN's GN). Phones: the cover art covered "SYSTEM" (pre-existing),
  `.official-cover__body` now paints above it.
- audit.mjs typography-leak check and build-lib-css's platform @font-face guard now name ZenDS. TASA .otf files left
  in `src/assets/fonts` unreferenced.
- Gate `--all --isolated --keep-going` (GO 11:34): all green except Dark mode audit, 1 error per run on a random page
  (action-bar, then description-list): "Failed to send error to Vite server". That is Vite 8's error forwarder on the
  gate's private server (hmr: false, no socket), not a page error; the audit now ignores that line
  (IGNORED_CONSOLE). `--failed` re-run PASS (report 2026-12-17T07-08-27). Studio E2E 488/488 both runs.
- User follow-up: phones show one cover horse, centred and moved down above the meta row (the two overlapped at 320,
  the art touched SYSTEM); the intro runs 40/44 on desktop and 28/32 on phones (was 48/36), each a `zen-allow-mixed-type`.
  Gate `--isolated --pages=overviews` PASS (GO 16:44).
- User follow-up: every ZenDS text runs at letter-spacing 0 (Display, Display-Extra, Heading, Subheading tracking
  tokens in the Zen-Platform block = 0px; the negative Figma values were tuned for TASA). Library previews keep Inter
  and their own tracking. Gate `--all --isolated --keep-going` PASS (GO 17:01, report 2026-12-17T10-02-12), E2E 488/488.

## Studio: the Projects page's title and New project in the top bar (S)

User (via Bug), with a screenshot of the Projects heading and its black New project button: "dời lên top bar luôn".
- `useProjectsGrid()` (project/activeProject.ts) says when the Studio home shows the projects grid. The top bar
  (shell/PanelHeaders.tsx) then reads "Projects" in its centre, Body/Base/Bold like a page's name. Its primary action
  is New project, for the admin, phone too. It takes tertiary while Save all is the primary, as Export does.
- ProjectsGrid (project/ProjectsHome.tsx) lost its h2 + button header. Its dashed New project tile is gone too: it
  repeated the bar's button, and Figma's file browser has none. The Pages panel keeps its New project icon.
- Then (user via Bug): "để các card project ngang hàng với sidebar bên trái". `.studio-projects` padding is now
  `0 8px 8px 0` (was 48/32 px; the 48 px top cleared the old floating corner bar). The first card's top is the Pages
  pane's top. The canvas area's own 8 px gutter is the gap from the pane, the panes' gutter. The card's focus ring is
  inset (-2px): the scroller is flush, and a ring outside the card would be cut.
- E2E: new row S-16 (bar title centred, New project at the end opens the page, nothing left in the grid, Drafts'
  home has neither). build-check's `getByRole("button", { name: "New project" }).first()` still finds the bar's.

## Studio: a page's title on the canvas follows Dark (S)

- User sent a screenshot of a dark canvas where "Untitled page 5" and its kicker were near-black, with the note "Các chữ
  không đổi sang dark theme".
- Cause: StudioBoard gives its title `useCanvasNoteModes()` (the chrome's `data-theme`, typography dashboard).
  BuilderBoard's three titles (the page, Trash, "Page not found") had no such modes, so they took the page's Mode.
- Fix: the hook moved to `board/canvasNoteModes.ts`, and both boards use it.
- Test: new E2E row S-17 (`shell.mjs`). On a Dashboard page, the title and kicker are dark in a Light chrome and light
  in a Dark one, while the frames stay Light. The row restores the chrome mode afterwards.

## Studio: a double-click on a Table cell's text right after a cell edit (S)

User (via Bug): "sửa lỗi double-click ô Table luôn" (BACKLOG P3, found by the 12-16 gate).
- Cause: a cell edit writes data.ts, and about 0.6 s after the canvas shows the new words the Table draws its rows
  anew. `selectedRef` and `partRef` (SelectionLayer) still held the removed nodes until the DOM watcher resolved them
  again (150 ms later; a part not found yet waits up to 700 ms). A click in that window missed the selected cell's
  owner (`deepAt` compares `hosts[0]`), so it selected the Table, and the double-click went on to its Data-Row.
- Fix: `liveSelection()` runs at the start of a press and of a double-click. When the owner's hosts or the part's
  element are no longer connected, or the stored part has no live part yet, it resolves the selection against the
  canvas as drawn now.
- DA-08 waits 600 ms again (2500 ms since 12-16). New row DA-11: it ⌘-clicks the cell, waits for the Table to draw it
  anew, then double-clicks at once.
- Checks: on main's SelectionLayer the DA-11 probe selected "Data-Row · row 2 of Table" in 2 of 3 runs (the third
  redraw came before the ⌘-click), and DA-08 at 600 ms failed 1 of 3. With the fix: the probe 5/5 (redrawn
  55–162 ms after the ⌘-click), DA-08 5/5 without retry. P3 moved to `BACKLOG-archive.md`. Gate `--isolated
  --keep-going` PASS (E2E 489 works, 0 broken; NO-13 passed on retry after a cut Studio load).
