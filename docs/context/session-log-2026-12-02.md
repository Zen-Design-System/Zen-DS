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

## DatePicker: the day grid takes the APG keys (S)

- Why: the user approved it on 12-02 (left over from the Vue W3 session on 11-29: the day grid had no arrow keys, and
  Tab walked through every day).
- Model (`src/components/DatePicker/model.ts`, shared with Vue):
  - `datePickerKeyTarget`: arrows a day or a week, Home / End to Monday / Sunday, Page Up / Down a month and with Shift a
    year (a shorter month takes its last day), held to minDate / maxDate; Alt, Ctrl and Meta are left to the browser.
  - `datePickerMonthShowing`: the shown months turn as little as it takes (one month in a dual calendar).
  - `datePickerTabbableDay`: the roving tab stop (the moved day, the selection, today, else the first day that can be
    picked).
  - `datePickerFocusDayAfterAction` now focuses that day.
- React `DatePicker.tsx` and Vue `DatePicker.ts`: each day button takes `tabindex` 0 / -1 and a keydown handler; focus
  follows after the render (React effect, Vue `nextTick`).
- Docs: the keyboard table and a11y line in `guidelines.source.mjs`; `npm run guidelines:build`.
- Tests:
  - New `tests/interaction/date-picker-keys.test.tsx`.
  - The Vue behaviour scenarios that used Tab to reach the next day now use the arrows. The DatePicker scenario runs
    →, ↓, End, →, Page Down, Shift+Page Up and ↑ four times across three months.
- SSR parity: DatePicker, DateField and DatePickerSheet 95/95.
- Gate 1 (`--isolated --files=…`, page date-picker): PASS. Vitest 122/122, audit 1512/390/320, dark mode, Studio E2E
  484/0. Behaviour gave 4 new warnings: "day … is removed from the Tab order". The keyboard check counts roving tabindex
  only inside APG composite roles, and the day grid had none.
- Fix at its owner: each month is now an APG grid. `.zen-date-picker__calendar` is `role="grid"`, named by its month
  (`aria-multiselectable` for a range). The weekday row is `role="row"` with `columnheader`s named in full
  (`datePickerWeekdayNames`). `.zen-date-picker__grid` is a `rowgroup` holding a `.zen-date-picker__week` row per week
  (`datePickerMonthWeeks`). Each day sits in a `.zen-date-picker__cell` `gridcell`, which takes `aria-selected` on the
  days the selection covers (`datePickerDaySelected`).
  - CSS: each week is the 7-column grid, the old grid is a flex column with the same 2px row gap, the cell is a flex box
    with `min-width: 0`, and the range strip's week ends use `:first-child` / `:last-child` cells.
  - The contract's cell selector follows the new nesting (`_date-picker-shared.mjs`). SSR parity is 95/95 again.
- Visual diff (before from a detached main worktree at 213f7acf, after from the branch, both `--isolated`; date-picker
  and schedule at 1512 and 390): 32 identical, 0 changed.
- Gate 2: one error in Behaviour. On the dual "Time off request" calendar, one month's grid had no day in the tab order:
  one tab stop for the whole calendar left the other month's grid unreachable. Fix: each month's grid is its own tab stop
  (`datePickerTabbableDay(month, …)`); the keys still cross months, and focus goes to the moved day's panel
  (`datePickerMonthOffset`). After an inline Submit / Cancel, focus goes to a selected tab stop, else the first.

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

## Settings head: Back and "Settings" centred (Bug, XS)

User: "chỗ này nên bỏ tên project chỗ điều hướng. chỉ còn button back và chữ settings canh giữa bold lên".

- The head is a 3-track grid (`1fr auto 1fr`): Back at the start, and "Settings" (or "New project") centred on the pane
  in Body/Extra/Bold, TopNavigation's bar title style.
- The dialog takes `aria-label` "<name> · Settings" instead of `aria-labelledby`, so assistive tech still hears the
  project and the 7 E2E locators by that name keep working. The unused title id goes.
- Measured on a private server: Body/Extra/Bold drew at 500, because every Zen text style's weight is an emphasis
  variable and the Studio chrome is Emphasis=Light (Bold 500). The title takes `data-emphasis="medium"`, Zen's default
  mode where Bold is 600. That is a mode, not a hand-set weight.
  - Now 600 15px, centred on the pane (centre 178 at 1512, 195 at 390), 86 / 103px clear of Back.
