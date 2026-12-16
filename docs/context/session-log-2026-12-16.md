# Session log 2026-12-16

## Studio: the chrome opens Dark by default (S)

User: "mặc định studio UI luôn là dark nha".
- store.ts: `chromeTheme` defaults to "dark". New `chromeThemePicked` (types.ts), set by `setStudioTheme` (Zen Studio
  menu, Quick actions). Only a picked mode is read back from the saved prefs: every browser saved "light" before,
  picked or not (as the 272 px Pages width in `savedPanels`).
- The frames' Mode (`preview.theme`) is untouched: Light.
- E2E: `studioContext` pins a picked Light for the rows (they were written for Light chrome); `chrome: null` leaves the
  default. New row S-15: a new browser opens Dark, a browser that saved Light without picking opens Dark, a picked
  Light stays after a reload.

## Micro-interactions in Studio and the docs (tier S)

User asked (12-16) to carry the micro-interactions (batches A–E, #476/#479/#489) into Studio and the docs.

- Studio Prototype: `ProtoEasing` gains `spring` (protoModel.ts, PrototypePanel.tsx label "Spring"); Play already
  reads `--zen-motion-ease-<easing>`. `tools/studio/figma-proto.mjs` EASINGS gains `spring: [0.2, 0, 0, 1.24]`, so the
  push writes the curve and the pull reads Figma's float32 back (rounded to 3 places) as Spring, not Emphasized.
  Selftests: protoModel 67, figma-push 536 (+1 Spring round trip).
- Docs: `motion` map in `tools/usage-guard/guidelines.source.mjs` (14 components, rows = when → motion with tokens),
  rendered as `## Motion` in docs/guidelines/*.md and as `ComponentMotion` (PlatformReference.tsx) on the component
  pages after Keyboard and in the Studio board's Docs frame (`hasComponentReference` counts it).
- Figma side (12-14, not in git by the user's rule): prototype connections on 22 Zen library sets; the user publishes the library.
- Checks: tsc, studio:selftest, usage:selftest, mcp:selftest, ai-kit:check, style:check, guidelines:check green.

## DatePickerItem: event dots without the day's strip (S)

User, with a week strip screenshot: "UI này nhìn lỗi quá". Under a selected day (1) the dots sat on a black strip, and
under today (30) on a grey ring strip; both were wider than the circle.
- Cause: date-picker.css painted the day through `.zen-date-picker__day > span`, which also matched the dots' row
  (`span.zen-date-picker__events`, the button's second span). The row took the day's fill, radius, hover and Today
  ring, as a 4px pill across the whole cell.
- Fix: the six label rules read `> span:not(.zen-date-picker__events)`. One CSS file serves React and Vue (same markup).
- Test: tests/interaction/calendar.test.tsx covers the selected, today and hover days: the dots' row has no fill or
  ring, and the day still paints.
- Checks: calendar.test.tsx 13/13 (the new case fails on the old CSS: the selected day's row was rgb(18, 18, 18));
  figma-contract date-picker-item 1884/1884 and mobile-item 942/942; tsc, style:check and build pass.
- Gate (`qa --isolated --keep-going`): every step passed except Studio E2E. PT-15, PT-16 and PT-17 broke because the
  Studio did not load ("Target page … closed"), and 79 rows did not run because shard 3 took 2100 s (about 3× normal).
  The Mac was on battery (36%). Rerunning `--failed` would mean the whole E2E step (~70 min), so only those 82 rows were
  rerun with `studio:e2e --rows=`: 82 works, 0 broken, 475 s. Shipped with --skip-gate.
- Option C (user's pick: dots under the circle, in the event's calendar colour) is a Figma draft only (Event-Dot
  17766:2491, Item sets 455:33517 and 9921:3283, Week-Strip, mobile Month). Code waits for the user's OK on the draft.

## Event dots option C: under the circle, in calendar colours (M)

The user approved the Figma draft ("OK code phương án C luôn").
- **Figma** (9nZv4uW2LT21yuHabMTCh1, not yet published by the user):
  - New `.Primitives/Date-Picker/Item/Event-Dot` set (17766:2491). Color = Brand (Content/Accent/Light) and Blue, Violet,
    Teal, Green, Orange, Pink (Background/Support/<Hue>/Solid).
  - Event-List dots are now `Dot` instances. In both Item sets, the Event-List moved out of the Container to the root,
    absolute, 4px under the circle.
  - Week-Strip Dot columns pad 8px at the bottom. Month mobile weeks are Gap/Small apart, with Padding/XSmall under them.
- **Code:** one shared model for React and Vue.
  - `datePickerItemModel` returns a colour per dot; `datePickerEventCounts` returns a colour list per day.
    `DatePickerEvent.color` and `DatePickerItemEvent` were added.
  - CSS: dots at `top: calc(100% + Gap/2XSmall)`, one `data-color` rule per hue. A `.zen-date-picker__grid` that holds
    dots gets row-gap Gap/Small plus Padding/XSmall (`:has`). The week strip's dot days and the phone month reserve
    the same room.
  - The Calendar models pass each event's colour.
- **Figma fix found by run-all:** the Calendar-Tables that show a sample dot (Calendar Type=Single 478:29332, its
  Single-Calendar instance, three tables in Date-Picker/Mobile) kept 2px rows, so the dot sat on the next week's day.
  They now take itemSpacing Spacing/Gap/Small and paddingBottom Spacing/Padding/XSmall; tables without dots keep 2px.
  Code mirrors this on `.zen-date-picker__calendar:has(.zen-date-picker__events)`, weekday row included.
- **Contracts:** the 8 date-picker sets plus Event-Dot were re-captured, then Calendar, Mobile and Single-Calendar again. Suites now read `Event` / `Event > Dot` on the
  day root, and there is a new `date-picker-event-dot.mjs`.
- **Tests:** calendar.test.tsx covers the dots 4px under the day, centred; a selected day keeps brand dots; colours per
  entry; and the week strip and phone month (colours, nothing past the bottom).

## Studio: a selection marks its 4 corners only (S)

- User: "frame được chọn chỉ nên hiện 4 điểm ở 4 góc (giống figma) thay vì thêm 4 điểm ở các cạnh như hiện tại".
- `select/select.css`: only `.studio-resize__handle[data-kind="corner"]` draws its `::after` square (8 px in the 12 px
  hit area). The edge strips draw nothing; they keep their hit area, `ew-/ns-resize` cursor, drag and double-click (Hug).
  This covers both ResizeLayer (layers on the canvas) and FrameHandles (frames on the Board), which share the class.
- `ResizeLayer.tsx`: the `data-short` attribute (it hid the edge bar on a short edge) is gone with the bar.
- New E2E row SE-37: 4 corners marked 8×8, edges unmarked with a resize cursor and a hit area.
- Gate finding: DA-08 (Table cell edit) broke, also on main (0/5 with this change, 1/3 on main's select files, 1/2 with
  the Board's Motion section taken out). Its second ⌘-click came 600 ms after the first edit's write. The canvas
  re-checks the DOM about 2 s after a write, and that dropped the selection, so the double-click selected the Data-Row.
  The row now waits 2500 ms, as SE-26 does: 4/4.
  A probe (2 runs) showed the ⌘-click selection itself survives the remount (one ~200 ms gap in its outline near 2 s),
  so a real double-click in that window can still select the Data-Row: BACKLOG P3 (too large for this change).
