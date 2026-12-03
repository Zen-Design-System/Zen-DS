# Session log 2026-12-03

## SVG pasted or dropped as vector layers (Bug)

User: "cho phép copy hoặc kéo svg vào canvas". Asked with three mockups (vectors, a picture, or by SVG); they picked
"Vector chỉnh được". Before this, a dropped `.svg` went in as a picture (an image-filled Rectangle), and pasted SVG
markup did nothing.

- **Model** (`draw/svgModel.ts`, pure; `svgModel.selftest.mjs`, 44 checks, in `studio:selftest`):
  - A small XML reader, then SVG's paint cascade: presentation attributes, `<style>` tag and class rules, `style`.
  - Paths come out in Shape's grammar, absolute M / L / C / Q / Z: relative commands, H / V, S / T, and arcs to cubics
    (F.6.5), with compact arc flags.
  - rect (rounded), circle, ellipse, line, polyline and polygon become paths. Transforms, the root viewBox (meet or
    none) and `<use>` apply.
  - currentColor takes `color`; a gradient paints its first stop.
  - Text, pictures, clip paths, masks, filters and opacity are left out, as `notes`.
  - `nearestPaint` picks the token by OKLab distance.
- **Canvas** (`drawTool.ts placeSvgAt`): placed as a picture is (where it fell, centred for a paste, scaled down to fit).
  - The palette is every Shape fill and stroke token as the frame paints it: a probe in the frame, opaque colours only.
  - One edit, "Place <name>": a `<Box data-name>` free frame of absolute vector Shapes, through penModel
    vectorLayer / vectorCode's form.
  - Notes go on the status line as a warning.
- **Entry points:**
  - `fileDrop.ts placeFiles`: SVG files first, as vectors. Unreadable, empty, or over `MAX_SVG_VECTORS` (300) go as a
    picture, with the reason.
  - `pasteSvgMarkup`: markup becomes a File, then the same path.
  - `clipboard.ts`: an SVG file pastes even when its name comes as text, and `image/svg+xml` or `text/plain` markup
    goes to `svgPaste`.
- **E2E FW-317:**
  - Paste markup: a Badge frame 48 × 48 with 2 vectors, token fill and stroke, stroke 2 × 2, no hex.
  - Drop leaf.svg: a 10 × 10 frame.
  - One Undo takes the drop back.
- **Giám sát's notes:**
  - **Threshold:** none. Every colour takes its nearest token, as the user's option said ("SVG nhiều màu có thể lệch
    màu nhẹ"); Shape takes tokens only. Said in svgModel's header.
  - **Untrusted text:** `sanitizeSvg` runs before the reader and when `uploadPhotos` keeps an SVG (an owner fix: every
    SVG upload, from Assets too, had been stored as given, and a blob opened in a tab runs as the Studio's page). It
    takes out:
    - script, foreignObject and animation elements;
    - on… handlers;
    - an href that is not #id or data:image/(png|jpeg|gif|webp), an encoded one included;
    - any javascript: left.
    A note says when something was removed.
  - Selftest 54:
    - a hostile SVG keeps its shapes and loses everything that runs or fetches;
    - a viewBox off the origin, matrix inside translate, skewX, a nested svg's x / y, and a scaled stroke width.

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
- **Slip caught by the suites:** the A1 State toggle that refreshed Checkbox/Text's nested overrides also dropped the
  Disabled × Select=No Check-Mark Container override (Color/Background/Solid-Disabled, the grey code draws for a
  `disabled` box) back to the Mark's Unselected/Default. Rebound on both Check-Sides, re-captured; 48/48 group A suites.
  Lesson: after a State toggle on a nested instance, re-capture and run the suite of every set that holds it.
