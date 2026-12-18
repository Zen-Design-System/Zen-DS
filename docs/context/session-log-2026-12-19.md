# Session log — 2026-12-19

## Docs cover: no centre line on phones (XS)

- User, after main screenshots: "Ẩn đường kẻ trên phone". The phone cover's centred horse sat on the divider.
- platform.css ≤760px: `.official-cover__divider { visibility: hidden; }` (visibility keeps the flex filler, so the
  meta row stays at the bottom: 32px gap at 390/320/1512). Desktop keeps the line.
- Gate `--isolated --pages=overviews --files=src/platform/platform.css` (GO 00:41) PASS; its one ⚠ is 0 contact sheets
  (the home page has no examples), checked with cover shots at 390/320/1512 instead.
