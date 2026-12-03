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
