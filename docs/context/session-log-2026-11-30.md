# Session log 2026-11-30

## Typography: Button labels in the Text styles table (tier S, Bug session)

User: "Chỗ này thiếu button label" (a screenshot of Project settings › Typography › Text styles, Display Extra 1 …
Subheading). Same branch as the Chat-Control width (`zen/fix/studio-chat-control-board-width-20261129`, one gate).

- **Cause.** `TYPE_SCALE_ROWS` (tools/studio/project-theme.mjs) took the plugin's 17 preview rows
  (TYPESCALE_PREVIEW_ROWS); the plugin's variable writer (src/plugin/code.js TYPE_TOKENS) also writes Button-Label-XL …
  XS, so a project's scale left the buttons on the mode's sizes and the table never listed them.
- **Fix.**
  - `TYPE_SCALE_ROWS` gains the five Button-Label rows with the plugin's offsets, line-height ratios and curated 14 / 16
    values; `typeStepName` maps a step to its Figma name ("button-label-xl" → "Button-Label-XL") for the shipped
    modes' values (Typography Configuration) and the table's labels ("Button Label XL").
  - The nudge's Styles add Button (the plugin's Target role); the theme preview lists Button-Label/XL … XS.
  - theme.css writes `--zen-typography-*-button-label-*` (tokens.css has them; the selftest checks every name).
- **Tests.** project-theme selftest 2137 (22 sizes × 3 + 3 fonts, every one a Zen token; Popular's Button-Label-XL
  20 / 32 / -0.4; base 14's Button-Label-M 14 / 20 / 0). studio:selftest, icons:check, style:check ✓.

## Theme preview: the frame view's corner as the editor's frames (tier XS, Bug session)

User: "phần frame view không bo góc đồng bộ như trong editor" (a screenshot of the Typography gallery's frame).
Same branch (one gate).

- **Cause.** `.studio-theme-preview__column` is the project's ZenProvider root and took `--zen-corner-radius-2-xlarge`
  (24px) in the project's radius mode, while the editor's frames (board.css `.studio-frame`) take Corner-Radius/Large
  of the Studio chrome (16px).
- **Fix (`project/project.css`).** `--studio-preview-frame-radius` is set on `.studio-theme-preview__columns` (outside the
  ZenProvider, so it resolves in the chrome) to `--zen-corner-radius-large`; the column's corner reads it.

## A drawn frame's screen parts were refused (tier S, Bug session)

User: "tạo frame không bật được các toggle này" (a screenshot: This is a screen › Desktop, Banner … Floating action all
off). Same branch (one gate). Reproduced in Giám sát's 5-minute slot (private server): Sidebar or Top bar center
clicked → "Not written: the page would break — Imports come from @zen-ds/react and @zen-ds/react/builder only, not
./src/components/undefined".

- **Cause.** A drawn frame's page imports only `@zen-ds/react/builder`. Op screenFrame (tools/studio/screen-frame.mjs)
  adds the AppShell's imports through `importEdits` (tools/studio/source-helpers.mjs), which picked the package only when
  the page already imported it (or was a template); else a relative module from its fixed 22-name folder map, where
  AppShell has none → "./src/components/undefined". slots.mjs `importChanges` already knew a builder page (LOCAL_PAGE).
- **Fix.** `LOCAL_PAGE` moves to source-helpers.mjs (slots.mjs re-exports it); `importEdits` takes the package on a
  builder page too.
- **Tests.** builder selftest 104: a builder-only page's Sidebar on imports AppShell from the package, no relative
  import, the page valid (fails without the fix). E2E FW-314 (Giám sát): drawn frame → This is a screen → Sidebar on →
  AppShell + Sidebar from @zen-ds/react, the switch reads on.
- **Never "undefined" again (Giám sát: "không bao giờ sinh ./src/components/undefined").** `importEdits` refuses a name
  its folder map lacks in a folder-import file, named ("add the import in the code"), instead of writing a broken
  module. `LOCAL_PAGE` lives in a leaf module, `tools/studio/local-page.mjs`: slots.mjs and source-helpers.mjs import
  each other through jsx-source.mjs, and loading source-helpers first read a constant before it was set. builder
  selftest 107 (the refusal, a mapped folder import, a builder page's package import); engine-iso lists local-page.

## Fonts list: Inter's row padding (tier XS, Bug session)

User: "Padding 2 bên lỗi" (a screenshot of the Fonts list's one row, "Ag Inter … Zen · Variable"). Same branch.

- **Cause.** Inter's row kept an empty disclosure slot (16px) and an empty ⋯ slot (24px), so its samples line up with
  uploaded fonts' rows; alone in the list, that read as 32px before "Ag" and 36px after its kind.
- **Fix.** The slots render only when the list has an uploaded font; alone, the row (`data-plain` on its head) takes
  Spacing/Padding/Small on both sides (`project.css`).

## Component boards: every squeezed set at its Figma width (tier S, Bug session)

Every mistake fixed everywhere (after Chat-Control): a scan of every component page's board (Giám sát's GO 01:29,
private server) flagged a cell when a field was under 40px, its content overflowed its root, or the root was under
half its Figma FIXED width (component-widths.json).

- **Found:** Slider/Field 113 of 320, Uploader/File-Upload 103 of 320, Accordion/Text 278 of 643, Input/Text-Area 174
  of 400, Input/Autocomplete-Field 107 of 451, Calendar/Month · Toolbar · Time-Grid · Agenda, Schedule/Resource-Grid ·
  Itinerary · Slot-Picker (72 of 720) · Day-Planner, Timeline/Activity · Milestones · Gantt, and Input/Heading (H1 at
  216, its text cut; Figma 389 for every variant, 694:13062).
- **Fix.** `FIXED_WIDTHS` (mainComponent/MainComponentFrame.tsx) takes each one's Figma width. A rescan of those pages:
  0 squeezed cells (chat too).
- **Left as is:** Metric-Card (a width per variant: 345, 560, 169; its cells read fine); Chip/Number-Only (capped on
  purpose); Date-Picker 4px and Input/Heading 5px content past the root (the native input runs a few px past its field
  at every width: a component detail, not a squeeze).

## Small-fixes gate (Giám sát's GO 01:29)

- FW-314, FW-300, FW-299, S-13 alone: 4 works. Board scan as above. Gate `npm run qa -- --isolated --files=…` PASS: static
  ✓ (style, usage, Studio selftests, Icons, TS), Studio E2E 482 works · 0 broken (B-27 on retry).

## Screen › Canvas under an AppShell (user: "đổi màu nền sang ALT nó không đổi")

- **Cause.** Canvas wrote `canvas` on the Screen only. A Screen with a root AppShell (any frame part switched on; it
  stays when the parts are off, as `hiddenSlots`) shows the AppShell, which paints `--zen-app-shell-canvas` (Default)
  over the Screen's Alt.
- **Fix.**
  - `inspector/FramePanel.tsx`: the field reads the root AppShell's canvas (what shows). It writes the AppShell, then the
    Screen, squashed into one undo step (a write that changed nothing is not counted).
  - `tools/studio/screen-frame.mjs`: `wrapEdit` gives a new AppShell the Screen's canvas. An AppShell canvas equal to
    the Screen's keeps no AppShell alive when its last part goes.
- **Tests.** builder selftest 110 (3 new canvas cases). Studio E2E FW-315 (new): a desktop page, Alt → both props, the
  AppShell paints Canvas/Alt, the field reads Alt, one Undo takes both back.

## Screen › Corner radius on the canvas (user: "cho phép chỉnh bo góc (chỉ về mặt hiển thị trên canvas) của Screen Page", "an toàn là để mặc định là bo góc =0")

- **What.** A Screen's `radius` (dialect `SCREEN_RADII`: the Corner-Radius steps) is read by the board only:
  - `render/frames.ts` carries it on the screen frame;
  - `BuilderBoard.tsx` passes `radiusValue(radius ?? "none")` to `StudioFrame`, which sets `--studio-frame-radius`;
  - `board.css` reads it, else Corner-Radius/Large for the other frames (examples, overlays).
  - Screens are square by default.
- The runtime Screen drops the prop, so the app code, Present and Play do not change. Figma push lists it among the
  Screen's board props (no "not pushed" note).
- `FramePanel.tsx`: a Corner radius field (ScaleField, RADIUS_STEPS) in the Screen section for plain frames and device
  Screens. None removes the prop. It measures its steps on the frame (InspectorHostContext = the frame element), so the
  list reads "Large 16px" as Appearance's does. The first FW-316 run caught it showing names only.
- Theme preview frame view: square (`--studio-preview-frame-radius: 0`), kept in step with the editor's default (11-30
  morning: "đồng bộ như trong editor").
- **Tests.** builder selftest 112 (radius valid, other value refused). Studio E2E FW-316 (new): square by default →
  Large → None.
