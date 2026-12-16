# Session log 2026-12-15

## Studio: double-click on a text in a frame selects it (S)

User: "lỗi bấm double vào text bên trong 1 frame nó thành edit text chứ không phải chọn layer text đó".
- SelectionLayer `onDoubleClick`: a double-click that reaches a text layer selects it and opens no editor; the next
  double-click on the selected text, or Enter, edits it. That is how an instance's text has worked since 10-27.
  Before, one double-click both selected and edited in two places:
  - the drill from a selected frame to its child (`layerInside`);
  - a Screen's own Text that the double-click's first click selected.
- Root cause of the second case: a pointerdown's `detail` is 0 in Chromium (the probe recorded p0 m1 p0 m2), so
  `pressSelectionRef`'s `detail <= 1` guard never held. The ref holds the selection the first click made, and the
  instance flows depend on that, so it is kept as it is and its comment now says so.
  New `sequenceStartRef`: the capture layer's `onMouseDown` (mousedown has the click count) copies the selection from
  before the press, at click 1. A text edits only if it was selected before the double-click began.
- E2E FW-327 covers three cases: a Screen's own Text from nothing selected, a Stack in a Screen, and a Stack on the
  canvas. Each goes double-click → Text with no editor, then double-click → edits, with ⌘Z. It fails on main at the
  Screen's own Text.
  - After the first edit the canvas names elements by id instead of line:column, so the row finds layers by their words.
  - A Stack reads "Frame" in the Inspector and in Layers.
- Same-root note: SpacingLayer's `event.detail >= 2` on pointerdown never holds in Chromium either. It is not touched,
  because no symptom is known.
