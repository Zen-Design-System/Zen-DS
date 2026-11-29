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
