# Session log 2026-12-02

## Project settings laid out as the editor (Bug)

User, with a screenshot of Project settings › Color on Typography: "Phàn chia khung giao diện này chưa đẹp … nên chia kiểu
y hệt trong editor", then "cho hẳn bên phải thành canvas", "phần button và segment góc bên phải thành floating", "các tab
chuyển bên canvas thành floating segmented".

- **Layout** (`project/project.css`, `ProjectSetup.tsx`), after studio.css (B4):
  - The window takes Background/Canvas/Flat; the pane and the canvas sit 8px apart and 8px from the edges. There is no
    top bar.
  - The settings are a Border pane (Surface, a Pale hairline, Corner-Radius/XLarge). Close and the name are on top,
    then the tabs and the panel.
  - The preview is a canvas: the Pale field, XLarge corners and the editor's dot grid (1px Neutral/Subtle every 24px),
    scrolling with the frames.
- **Floating bars** are the editor's tools pill: canvas.css's `.studio-canvas-tools` rule also selects
  `.studio-project-setup__float`, the dividers are `.studio-canvas-tools__divider`, and ProjectSetup imports canvas.css.
  project.css only places them. Giám sát: "dùng đúng kiểu nổi đang có ở editor (B4), không tạo kiểu mới".
  - Top right: Undo, Redo, Reset to Zen | Mode (Light · Dark · Both, `aria-label` "Mode", was "Preview") | Cancel,
    Save.
  - Foot, centred: the galleries as a Segmented (`aria-label` "Preview", Level=Primary, the pill as its track), where
    the editor's tools float. At the top it would collide with the actions on a 1280 window.
  - They come first in the tab order after the settings.
- **Frames** (`ThemePreview.tsx`): each colour mode is a frame with its name above (Caption/Medium, Light), as the
  editor's frames:
  - square, as Screens are since #461;
  - on the project's Canvas/Default;
  - a 1px Pale ring.
  - The gallery switch moved out of ThemePreview (`GALLERY` exported).
- **Narrow (≤ 900px):** one scrolling column: the pane, then the canvas.
  - Both bars stack in the flow above the frames. Floating, the wrapped actions covered the first frame, and the
    galleries sat a long scroll away at the foot.
  - The divider before Cancel hides, so a wrapped first row does not end on it.
- **Screenshots on a private server** (New project opened, then Cancel):
  - 1512 and 1280: the bars do not meet (1280: actions 791–1256, galleries 554–1074 at the foot).
  - 390: no sideways scroll; the bars are tidy above the form's frames.
- **E2E:** S-13 reads the gallery from the "Preview" group's pressed button (was the "Preview" tablist).

## Settings: popover Search alignment and swatches on the left (Bug)

User, on the settings page: "label Search trong thanh search align bị sai" (an inline SelectField's popover Search showed
its placeholder at the end), then "watch màu trong input nên để bên trái". Asked with two mockups; they picked "Sát mép
trái ô".

- **Search (library, `Input/input.css`).** The inline rules `.zen-input-field[data-layout="inline"] .zen-input__native
  { text-align: end }` and the trigger's `justify-content: flex-end` were descendant selectors. The Select's popover
  sits inside the field, so they reached the Search's own input.
  - They now use child combinators (`> .zen-input__control > …`), matching only the field's own native or trigger.
  - Only InputField and SelectField take the inline layout, and both put the native right under the control.
  - Test: `tests/interaction/input-popups.test.tsx`: the search is start-aligned and the trigger stays flex-end.
- **Swatches (`ProjectSetup.tsx`).** The library draws `leading` after an inline label (Figma Input/Inline-Field), and
  ColorField inline puts its swatch after the hex. So the page does it:
  - `lead(visual, text)` puts the colour (or the theme art) inside the label, before its text: Status, Sector and
    Component theme.
  - The hex fields (Primary, Neutral, Status) go unlabelled and not inline, with an `aria-label`, so ColorField's own
    swatch leads the hex.
  - E2E locators keep working: they find fields by their names, not by where the swatch sits.
