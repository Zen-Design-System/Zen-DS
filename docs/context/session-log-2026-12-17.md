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
