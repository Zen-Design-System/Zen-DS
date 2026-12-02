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
