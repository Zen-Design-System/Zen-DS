# Session log 2026-12-12

## Studio gradient bar: end stops inside the bar (Bug, S)

User, with screenshots of Fill › Gradient ("Component của studio lỗi", then "phần lỗi thanh slider của studio chưa fix
sao?"): the end handles hung half outside the bar (it was inset by margin-inline, the stops at 0% / 100% of its width),
and a transparent stop's handle (currentColor transparent) was an empty white ring over the white panel, which read as
cut off. Asked once what was wrong (2026-12-06, no answer) instead of reading the screenshot closely: the slip.

- GradientFillRow.tsx `stopLeft(at)`: a stop sits at `inset + (100% - 2 × inset) × at`, `--studio-stop-inset` = half the
  bar's height; the preview's colour stops use the same positions (the end colours fill the ends), and the pointer
  maps through the same run (`atOf`).
- appearance.css: the bar is a pill (Corner Radius/Rounded), full width of its column; a handle paints its colour over
  a checkerboard (4px squares), as the bar does.
- E2E FW-182's bar press at 25% of the stops' run. FW-181 / FW-182 work; screenshot before/after sent to the user.

## Docs on Canvas/Default, header on Surface/Alt (Bug, L: platform chrome + AppShell CSS)

User, with a screenshot of the Button docs page: "Phần document nền canvas nên dùng canvas-default và nền của top
navigation nên dùng surface alt".
- PlatformApp.tsx: the docs AppShell `canvas="default"` (was "flat"); the docs Sidebar `background="alt"` (Surface/Alt,
  the Sidebar that is seamless on Canvas/Default; "flat" would be a white panel on the grey page).
- platform.css: `--official-canvas` Canvas/Default; the boxes stay Border (Surface/Default + Pale ring), which
  theme/box-on-canvas allows on Canvas/Default.
- app-shell.css: `--zen-app-shell-surface` per canvas (Default → Surface/Alt, Alt → Surface/Default, Flat → Surface/Flat),
  the header's fill; it painted `--zen-app-shell-canvas`. Same values in light and dark (light-neutral-2 / white /
  white; dark-neutral-1 / dark-neutral-2 / dark-neutral-1), no component theme re-declares them: other apps look the
  same.
- Gate `--isolated --all --keep-going`: PASS (report .qa/reports/2026-12-12T15-19-28-92715053.md): Vitest 123/123, audit
  1512/390/320 + dark 0 new, Studio E2E 485/485. One new behaviour ⚠ (dead click, E3 Product list heart at 1512) did not
  come back in 3 reruns of the page on a private server: load flake. docs/css-contract.json stale (another session's).
