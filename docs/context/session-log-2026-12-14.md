# Session log 2026-12-14

## Studio: ⌥ duplicate cursor (S)

User: "thiếu con trỏ đôi khi giữ option lúc rê chuột vào" (after #488's ⌥-drag copies).
- select.css: a two-arrow SVG cursor (zen-allow-raw-colour, as the rotate cursor) on `.studio-selection__capture[data-drags]`
  and `.studio-frame-label[data-movable]` while the viewport has `data-studio-option` (useOptionHeld), and on everything
  while it has `data-studio-copy` (drag.ts `follow` / `end`, frameMove.ts while `copy`).
- SelectionLayer `hoverAt` sets `data-drags` where a press would drag: `pressDrags` (drag.ts, shares `backgroundAt`
  with pressLayer's marquee test) or a layer on the canvas; never with ⌘ or on a part.
- edit.css: the drag's grabbing hand (`[data-studio-dragging]`, !important) now skips `[data-studio-copy]`, which
  beat the duplicate cursor through the ⌥-drag (FW-325's first run: "through the ⌥-drag: grabbing").
- E2E FW-325 + FW-324/312/270/275/106, B-37: 7/7 ✓ (`.qa/studio-e2e/2026-12-13T17-19-47.md`).

## Studio: Bottom navigation "Show labels" in Content (S)

User: Bottom navigation "không tắt được label" (quan-ly-task, Floating glass). The switch worked (FW-326 first run ✓);
the user could not find it: `propCategory` put `showLabels` in the folded Advanced group because its JSDoc says "the
label is still the accessible name" (ADVANCED_WORDS ran before the boolean rules). Probe screenshots: Content showed
CTA, Value and the items' Label fields, no switch; a tab (Nav-Item) has none either.
- propCategories.ts: a boolean named as a layer's show / hide (LAYER_BOOLEANS, CONTENT_BOOLEANS) is Content before the
  description words. Across docs/api this moves only BottomNavigation.showLabels and FormFieldset.hideLegend.
  Selftest +3 (29).
- E2E FW-326: Show labels in the open Content group on a Floating glass and a Default bar, off removes showLabels and
  the labels; broken without the fix ("sits in advanced"). With I-47, I-37, B-42: 4/4 ✓.
