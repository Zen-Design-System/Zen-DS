# Session log — 2026-12-19

## Docs cover: no centre line on phones (XS)

- User, after main screenshots: "Ẩn đường kẻ trên phone". The phone cover's centred horse sat on the divider.
- platform.css ≤760px: `.official-cover__divider { visibility: hidden; }` (visibility keeps the flex filler, so the
  meta row stays at the bottom: 32px gap at 390/320/1512). Desktop keeps the line.
- Gate `--isolated --pages=overviews --files=src/platform/platform.css` (GO 00:41) PASS; its one ⚠ is 0 contact sheets
  (the home page has no examples), checked with cover shots at 390/320/1512 instead.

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
