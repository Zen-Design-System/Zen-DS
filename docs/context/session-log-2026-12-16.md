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
