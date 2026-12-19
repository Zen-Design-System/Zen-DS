# Session log — 2026-12-19

## Docs cover: no centre line on phones (XS)

- User, after main screenshots: "Ẩn đường kẻ trên phone". The phone cover's centred horse sat on the divider.
- platform.css ≤760px: `.official-cover__divider { visibility: hidden; }` (visibility keeps the flex filler, so the
  meta row stays at the bottom: 32px gap at 390/320/1512). Desktop keeps the line.
- Gate `--isolated --pages=overviews --files=src/platform/platform.css` (GO 00:41) PASS; its one ⚠ is 0 contact sheets
  (the home page has no examples), checked with cover shots at 390/320/1512 instead.

## Studio: docs pages follow the chrome's Dark/Light (S)

User (screenshot of a Dark Studio on Iconography): "Lỗi bên trong còn light mode".
- Cause: `DocumentPage` (doc/DocumentPage.tsx) spread `previewAttributes(preview)`, so the page took the preview Mode.
  Only Present's Modes panel and Play set that Mode, and a docs page has neither, so it stayed Light. The 2026-10-27
  decision (Studio Dark changes the UI only) is about designs. A docs page is Studio's own reading page, not a design.
- Fix: the page keeps the other preview modes and takes `data-theme={chromeTheme}`. The canvas-area portal root
  (StudioApp) takes the chrome theme on a docs page or Studio's home, so their popovers and menus match the page.
- E2E: row S-18 checks Iconography with a Light chrome (page light, title dark), then Dark (page ≤ 0.2, title ≥ 0.8
  lightness), the Preview size popover (inline in the page) Dark, and the overlay layer Dark. It also checks that a
  component page's overlay layer keeps the preview Mode (Light). Menu and Tooltip portal into that layer, for example
  the Projects home's card ⋯ menu, which was Light on a Dark home.
- Checks: S-18 passes on the fix (Dark: page 0.07, title 0.99). With main's DocumentPage and StudioApp it fails ("Timed
  out waiting for the docs page takes the chrome's Dark"). S-17 and S-15 pass. tsc and studio:selftest pass.
  Evidence: `docs/context/evidence/studio-docs-page-dark-2026-12-19/`.

## Studio: docs pages use the ZenDS titles (S, same branch)

User (screenshot "INSTALL ZEN DS" in Inter): "lỗi không load font ZenDS".
- Cause: the docs site sets display and heading to ZenDS in the Zen-Platform block, `.official-platform[data-typography]`
  (platform.css, #500). Studio's docs page has no `.official-platform`, only the preview's `data-typography`
  (Dashboard: Inter). The page title kept the uppercase rule and lost the font.
- Fix: the block's selector is `:is(.official-platform, .studio-doc__page)[data-typography]`. The specificity is the
  same, so the docs site is unchanged. Text-style samples and example rows carry their own `data-typography` (the
  preview's), so they keep its family, as on the docs site.
- E2E: S-19 checks that the Installation title is ZenDS and the font is loaded (`document.fonts.check`). It also checks
  that Typography's first Display sample is not ZenDS.
- Checks: S-19 passes on the fix (Installation title ZenDS, loaded; Display sample Inter). With main's platform.css it
  fails ("the docs page title "Install Zen DS" is set in Inter"), which is the user's bug. S-18 still passes after
  merging main 4510554b (#503). Shots: `zends-before.png` / `zends-after.png` in the same evidence folder.
- Gate (tier L: platform.css, both fixes, after merging main 75686ff9 #504): `npm run qa -- --all --isolated
  --keep-going` PASS, 0 failing steps. Browser tests 124/124; audit 1512/390/320 and dark 0 errors, 0 new warnings;
  behaviour 0 errors; Studio E2E 493 works, 0 broken (B-40 passed on retry). `npm run build` passes. The 12 contact
  sheets show no change from this branch: the docs site still sets its example titles in ZenDS.

## `@zen-ds/vue` 0.3.0 release PR (S)

- User via Giám sát: "ok, mở session phát hành Vue 0.3.0". `platforms/vue/package.json` 0.2.0 → 0.3.0 (release.yml
  `publish-vue` wants the tag to equal it); `examples/vue-consumer-smoke` `^0.2.0` → `^0.3.0` (a 0.x caret would not
  take 0.3.0). No other pin in `platforms/vue`, `tools/code-languages` or the repo.
- CHANGELOG line written from `git diff vue-v0.2.0 origin/main -- platforms/vue` (12 files, 11 commits), each item
  checked in the diff: DatePicker APG grid + keys + one tab stop per month + coloured dots (also CalendarMonth),
  micro-interactions B (Tabs, Segmented) and D/E (BadgeCounter, IconButton icon, Rating, ProgressBar scaleX), icon
  tooltip follow loop, Form clears its announcement, Gantt chevron `base` and no phone assignee. styles.css and the
  web core ship from React's sources, so CSS-only fixes (batch A, AppShell header, TopNavigation) come too.
- Checks all exit 0: vue:check (W1–W4 ready, 497/497 Vue examples), vue:build (526 modules), vue:verify-package
  (`zen-ds-vue-0.3.0.tgz`: vue-tsc, vite build, SSR, JS 36.9 KB / CSS 100.1 KB gz budgets), studio:selftest,
  icons:check, `tsc --noEmit -p .`.
- Docs commit: typography decision 6 = keep (user 12-19: "A. Giữ nguyên…"), moved to the answered part of
  QUESTIONS.md / QUESTIONS.vi.md, noted in the 09-29 review's decisions list. No code or harness change.
- Tag `vue-v0.3.0` is not pushed: after the merge, Giám sát asks the user.

## Studio: a template Screen's auto layout can be edited and removed (L: AppShell API + Studio)
- User: "vẫn kẹt vụ template screnn đang là auto-layout và không cho tắt hoặc hiệu chỉnh auto layout đó"; repro with
  screenshots, the user picked A (show it as Figma's Auto layout: gap, padding, − remove).
- Cause: a template Screen is Screen › AppShell › Frame N; its layers sit in the AppShell Body (flex column, the layout's
  gap and page margin), which no Inspector field reached, so each frame read "Placed by the parent's auto layout".
- AppShell `bodyGap` / `bodyPaddingX` / `bodyPaddingY` (model.ts `appShellBodyStyle`, React + Vue; the Studio phone
  runtime's shell body uses it too). Props docs, Vue manifest (`vue:parity --write`) and compile-api regenerated.
- Inspector `ScreenBodyLayout.tsx` (FramePanel, after Screen): Gap and Horizontal / Vertical padding ScaleFields
  measured on the Body; − pins every Body layer at its px X / Y (`pinPlan`) and keeps the Screen's height (written when
  the flow had grown it: Dashboard 1428px; one ⌘Z for both via squashEdits), + unpins them in top-to-bottom order.
- Figma push: only a note for now (BACKLOG P3 line).
- E2E SP-25 (Mobile list + Dashboard templates): gap, padding, − in place (0.0px) with the height kept, one ⌘Z, X / Y
  unlocked, + back in place. 4 runs in one slot (the first measured in viewport px while selecting panned the canvas).
- Gate (`--isolated --keep-going`, GO 21:59): run 1 failed only on the stale AI UI catalog (`ai-ui:build` for the new
  props); run 2 PASS, Studio E2E 494 works · 0 broken, contact sheets app-shell 390/1512 unchanged.
