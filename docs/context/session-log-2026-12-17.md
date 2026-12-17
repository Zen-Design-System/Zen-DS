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
