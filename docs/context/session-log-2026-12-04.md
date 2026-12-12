# Session log 2026-12-04

## Docs "On this page": title aligned with its rows (Bug, XS)

User, with a screenshot: "Chỗ align ON THIS PAGE và Tomato chưa ngay". `PlatformOnThisPage` (PlatformReference.tsx)
wrapped the title in `<Box padding="xs">`, so it sat 8px right of the rows. It now takes `paddingY="xs"`: the same space
above and below, and no inset.

## Docs boxes: Border instead of a drop shadow (Bug, L: platform.css shell)

User, on the Installation page: "UI dùng canvas alt thì card nên áp dụng nền theo đúng skill của Zen là có border
chứ?". The docs AppShell is `canvas="flat"`, but every platform box drew Surface/Default + Shadow/Bottom/Level-1 through
`--platform-surface-background` / `--platform-surface-shadow` (platform.css). The harness `theme/box-on-canvas` reads
JSX only, so it never saw them.

- Tried Flat-Border first (Surface/Flat + Pale ring). Screenshots at 1512 in dark: Canvas/Flat = Surface/Flat =
  Canvas/Default (dark-neutral-1), so the grey preview stages and the #111 install commands vanished inside the boxes.
- Shipped Border: Surface/Default + `0 0 0 1px` Border/Neutral/Pale, in the root contract and the nested `[data-theme]`
  block. It is valid in both modes (light Canvas/Flat is white like Canvas/Alt; dark it equals Canvas/Default).
- The clickable Overviews cards take a Subtle ring, Subtle-hover on hover (Zen Card interactive), instead of the
  Level-2 hover shadow.
- Checked: 6 pages (overviews, installation, button, design-tokens, typography, iconography) light + dark on a private
  server (computed fill and ring per box), `npm run build`, `npm run qa -- --isolated --all`.
- Gate finding, fixed in the same change: the Vue behaviour scenarios "Toast … Undo" and "… close button" compared the
  screen right after the click, while the row stays "closing" only until the 600 ms exit fallback. Under the full suite
  Vue's had already gone (React `data-empty` absent, Vue `"true"`); alone it passed 3/3. The harness takes
  `compare: false` on a step (a "(not compared)" placeholder keeps the step numbers); both click steps use it, and the
  `wait: ROW_GONE` step still compares the end state.
