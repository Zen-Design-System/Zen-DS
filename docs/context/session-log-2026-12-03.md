# Session log 2026-12-03

## Figma parity group A: Figma follows code (tier M)

User, relayed by Giám sát and checked in its transcript: "dùng như code cho đồng bộ" (fix Figma to match code, code
unchanged), "đồng ý đề xuất việc 2, gộp vào nhóm A" (A3 joins), then in this chat "A" (Button Surface blur: a new
combined effect style). Live file `9nZv4uW2LT21yuHabMTCh1`; the library is not published (the user publishes).

- **A1:** Toggle content 1526:5945 Subtext → Caption/Regular; Segmented Item 1204:11690 gains State=Disabled (50%) and
  Focused × Select=Yes; Search/Default 846:37624 and Search/Popover 1604:27401 gain State=Disabled; Field-Only
  374:103464 Hover stroke weight bound again; Checkbox/Text 309:46871 and Radio-Button 373:96272 (mark alignment, gaps,
  Disabled Subtext). No variable was renamed (`*/Seclected/*` stays).
- **A2:** Number Left 421:10057 / Center 450:7900 Disabled steppers = Button/Icon-Main Disabled; Small field gaps on the
  Input batch (421:4108, 421:7303, 421:8388, 373:101815); Autocomplete-Field 1241:5616 Disabled; DatePicker 455:33517,
  460:34664, 478:30561, 895:31954, 9923:3576 (weekend days, selected-day dots); Time-Picker 460:38628 Range 64/80.
- **A3:** Button/Main 1026:8312 Surface Hover → Surface/Hover; Button/Overlay 1026:8747 and Icon-Overlay 291:41855
  White/Black rings on every state; Icon-Main 205:21062 (Surface Pressed/Disabled Effect/Overlay, Danger Disabled
  shadow, 2XSmall Tertiary Disabled, Positive Secondary Pressed, Primary Pressed icon); the Focus-Ring of Icon-Main,
  Icon-Flat 234:43906 and Icon-Overlay binds Corner-Radius/Rounded; Input/Heading 694:13062 H3 Containers 48.
- **Surface blur (option A):** new effect style Shadow/Action/Surface (key f6625d8d…) = Shadow/Action/Basic's drop
  shadow (bound Color/Shadow/Neutral/Light) + background blur 100, on the 33 Surface Default/Hover/Focused Containers
  of Button/Main and Icon-Main. Code side: the entry in `styles/source/figma/figma-styles.full.json`, `npm run
  styles:build` → `--zen-style-shadow-action-surface-shadow|-backdrop-filter`. button.css keeps one Effect/Overlay blur
  rule (same 50px), only its comment changed; rendered output is identical.
- **Repo:** contracts re-captured through MCP (capture-template + assemble), merged per set; every resolved
  `figmaExceptions` entry dropped (the Chrome placeholder line-height ones stay); `contracts.lock.json` regenerated with
  `node tools/figma-kit/figma-call.mjs lock` (it also refreshed stale Input-Conditions, Charts, Metric-Trend entries).
- **binding-diff selftest:** 10 CSS proposals while the contracts were uncommitted (MC-08); all false positives
  (focus radius on every `.zen-button`, Surface pressed, Flat positive, Primary content); none applied. It passes once
  the contracts are committed.
- Hidden Focus-Ring bindings inside contracts not re-captured stay stale; the suites do not check hidden layers.
