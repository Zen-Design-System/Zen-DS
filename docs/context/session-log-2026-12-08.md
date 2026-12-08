# Session log 2026-12-08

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

Checks: the sizingModel selftest passes 113/113 (8 new); `npm run studio:selftest` and tsc pass. New E2E row FW-318
(provisional id: messages to Giám sát were paused, so it was not confirmed) has not run yet, and neither has the gate:
both wait for a slot.
