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

## Figma parity, group B: Figma follows code (tier M)

The user settled QUESTIONS.md "Figma parity update 2026-09-29" as "dùng như code cho đồng bộ" (in the Giám sát chat):
edit the Figma library `9nZv4uW2LT21yuHabMTCh1` to match what code does, code unchanged. Group B (this session): Chat
bubbles, Table cells, the Breadcrumbs gap and the batch-2 Badge / Avatar / Table / Sidebar entries. Group A (form, date)
is the Timeline session's. Library not published (the user publishes); no variable renamed.

| Set (node) | Figma before | Now (= code) |
| --- | --- | --- |
| Chat/Bubble/Text-You 6349:59476 Social (6323:1354, 6328:4717) | Container BACKGROUND_BLUR 40 on an opaque fill | removed |
| Text-You / Text-Others Mobile (Actions 6349:55715, :56041, :55154, :55571) | Hover toolbar | removed (hold-to-react) |
| Desktop Actions (6349:55140, :55074, :54994, :55008) | Icon-Flat icons 20px Content/Neutral/Base (icon overrides) | 12 fresh Button/Icon-Flat Small Secondary instances: 16px at 8,8, Content/Neutral/Light |
| Chat/Reaction/Emoji/Static 6263:67248 (6 variants) | HUG 16 wide | FIXED 20, Element-Size/Popular/Base: pill 28 (44 with a count) |
| Table/Cell/Default Edit (Field 1603:23558, 4029:11462) | Field stroke CENTER | INSIDE |
| Control-Cell Toggle 1603:14287 / Radio 1603:14289 | FIXED 40 / FIXED 20×20 no layout | hug the control (36×20, 16×16) |
| Photo-Cell 1603:4668 (4 variants) | bare RECTANGLE "Photo" | Avatar/Single Square · Photo · Subtle XSmall / Small, product picture kept |
| Group-Avatar-Cell 1603:14300 | FIXED 182×60 | 182×28 (the Content slot), stack centred |
| Avatar-, Photo-, Group-Avatar-, Actions-, Editabled-Cell | descriptions disagreeing with the cell | rewritten |
| Breadcrumbs 4031:20194 | Gap/3XSmall with one child | 0, unbound |
| Badge 260:4825 Sky/Mint Solid Remove, On-Color Remove | On-Colors / Neutral/Strongest | On-Brights (as Yellow) / the label's On-White-Overlay/Strongest |
| Badge-Counter 9535:33812 | Medium Subtle pads 8; XSmall Orange Solid Text-Wrapper 2 | Spacing/Padding/2XSmall 4; 0 |
| Avatar/Single 223:9050 | 4 variants without Focus-Ring; Medium Violet ring Rounded; Large Square Solid roots Large; square Status on the square's corner token; Medium squares' dot 12px / inset 1; Photo squares without Status | rings added (Blue twin clones), Large, Base, Rounded, 8px at 32,32, Status added |
| Menu-Item Child 1536:27473 (24 variants) + 17 child stacks on Codebase Platform / HR-Platform | Wrapper pads 1/1, stacks gap 0 | pad 0, stacks Spacing/Gap/3XSmall |
| Small-Density rail 5974:20630 / 5974:25764 | Header / Search HUG, centred | FILL the 52px rail, content centred |
| Side-Bar/Master/Workspace 4218:9166 | name Heading/Subheading | Heading/4 |
| Section-Title 6044:81281 Hover | Flat/Hover fill | the Default fill |

Found on the way and fixed at the owner: the Sky/Mint variants of Badge and Badge-Counter (44 layers) and the
Sky/Mint/Bronze/Golden variants of Avatar/Single (256 layers) had no componentPropertyReferences, so Text, Remove,
Leading, Focus and Status did nothing on them; wired from their Yellow / Blue twins.

Stale in QUESTIONS.md: "Badge-Cell and Tag-Cell wrap" and "rows grow to 63–64px" — code has kept rows at
Table/Cell/Size and items on one line (NO_WRAP, as Figma) since 2026-10-13, so nothing to change.
Skipped (design questions without an answer in code): Breadcrumbs current-page and collapse, Typography Display/4, Chip S3.

Repo: suites drop the expired `figmaExceptions` (chat icons, Badge Remove colours, Control-Cell wrappers, Photo-Cell
strokes, Group-Avatar height, all of Avatar/Single, Menu-Item Child, Small-Density rail, Workspace name) and compare
Section-Title's Hover fill; `table-cell-photo` maps the Avatar like `table-cell-avatar`. Contracts re-captured with
`mcp-capture` for the 18 sets above only; the hash pass (52 sets differ from the lock) also flags Button, Input, Chip,
Popover, DatePicker … sets this change did not touch (group A is editing form/date now), left for their owners.
`contracts.lock.json` rebuilt (it was already stale on main).

Suites run (slot from Giám sát, 21:30): 30 group B suites + interactions. Two failures, fixed: the rebuilt Desktop
Actions frames are hidden, so Figma had not laid their buttons out (all at x 0); shown and hidden again in Figma (now 0 /
32 / 64) and Text-You / Text-Others re-captured. The Radio-Button wrapper now hugs its 16px mark like Checkbox, so its
root takes Checkbox's existing exception (code keeps the 20px Check-Wrapper). All 30 suites pass.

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
- **Follow-up after #468 (Bug's contract sweep, relayed by Giám sát):** the master Checkbox/Mark 311:47222
  Type=Default, State=Disabled, Select=No had drifted to Checkbox/Background/Unselected/Default too (the same A1
  toggle). Rebound to Color/Background/Solid-Disabled (the other Disabled variants were right), so Checkbox/Text's
  override and its main agree again. The six Checkbox/Radio sets were re-captured; besides that, only resolved hex values
  (Unselected/Default `#05050508`, Focus/Accent `#f755c9`, both as in code) and the Mark / Radio-Mark descriptions
  changed since the old capture.
- **Popover/Item Select-Control restored (user in Giám sát's chat: "Không chủ ý, trả Figma về"):** someone had
  dropped the one-option variant property from Primitives/Popover/Item 4031:26009, so Popover/Default 4031:26126 and
  Manual-Add-New 4031:27929 pointed at "State=…". Renaming the three variants back to "Select-Control=No, State=…"
  restored it (no version history needed); the re-capture matches the old contract's names and props. Other changes
  since that capture are resolved values and new descriptions only.
- **Live check before pushing #472 (after #471):** the hashes of all 115 sets were compared with the live file, and
  114 matched. Input/Autocomplete-Field 1241:5616 (Focused, Inputted-Focused) still named its two nested Popover/Item
  instances "State=Default". Those names come from before the Select-Control restore. The two variants were
  re-captured into `input-search.json` and the lock rebuilt, giving 115/115. The suite passes 474/474.

## vue-behaviour flake: the test frame's focus (tier S)

Group A's gate failed twice on one vue-behaviour scenario each (top-navigation-menu, review: "after step 1, press
{Tab}"); each passed alone. Vitest 5 gives each worker its own browser context and page; within a page the files run one
after another, each in a new iframe, and the earlier frames stay until the next batch. A first run that wrote
`document.hasFocus()` into the snapshot showed the cause: a file's new frame starts without the page's focus (and a Tab
out of the last control leaves it), so React's run often started unfocused and Vue's focused. A first `{Tab}` then works
only when Vitest's `keyboard` focuses the frame first, which it does only while nothing in the frame is focused.

Then 3 full `npm test` runs (slot 23:16): run 1 failed on top-navigation-menu, and the new one-line message named the real
difference: both sides focused, but the icon tooltip at `left: 390px` (React) vs `388.5px` (Vue). React plays first in a
file's fresh frame, and the tooltip measures its width once, while Inter may still be loading; Vue measures it loaded.
Runs 2 and 3 passed.

Fix (tests only): `play()` loads every font face and focuses the test frame before mounting, so both sides start alike;
a press focuses the frame when it lost the page's focus; the snapshot says when the frame has no focus; a failure's
message names the first differing line of React's and Vue's snapshots and both focus lines (the gate's report keeps only
that line). vue-behaviour alone: 135/135.

## Icon tooltip follows its anchor (tier S)

From the vue-behaviour flake (an icon tooltip measured once, while Inter loaded): Giám sát asked whether the single
measure is a component bug. It is: Enter on the Sidebar's focused collapse control (the same button in both states, focus
kept) moves it to the rail and renames it, and the open tooltip stayed where it had opened. A ResizeObserver would miss
a move without a resize, so `trackIconTooltip` (core, Tooltip/model.ts) follows the tooltip every frame while it shows:
it reads only the anchor's box, the layer's size and the viewport, writes nothing, and runs the full measure (which walks
the ancestors' styles) only when one of them changed (Giám sát's points: no layout thrash, the loop ends on close and
unmount). React's IconTooltipLayer and Vue's use it (one open icon tooltip at a time; its width is max-content, so
independent of where it sits).

Test (tests/interaction/icon-tooltip-follows-anchor.test.tsx, 5 cases), run before and after the fix:
- An IconButton that moves 200px and gets a longer name on Enter: main's code leaves the tooltip 227.7px off its centre;
  without the font preload, main's code already fails the first open at 3.35px (measured while Inter loaded).
- The loop reads the control every frame while open and stops after Escape and after unmount, in React and in Vue (on
  main no loop runs, so these fail).
After the fix: 5/5, vue-behaviour 135/135.
Popover/Menu use another mechanism (`watchAnchoredPlacement`: scroll, resize, ResizeObserver on the surface); no case is
known where their anchor moves while they are open, so they stay as they are.

Gate finding on the way (fixed at the owner): the full suite failed date-form's Form scenario after step 6 (the second,
valid submit): Vue's live region still said "1 field needs attention", React's was empty. After a submit the Form looks
for invalid fields for up to 6 frames (afterErrorsRender) before clearing, so the snapshot raced that window. Form (React
and Vue) now clears the announcement and cancels a pending one as each submit starts. The first gate run also failed
tooltip-toast and top-navigation-menu once each, before #469's harness fix was merged into this branch; the next full run
did not repeat them.

## Contract sweep after the text styles' paragraphSpacing re-binding (Bug, for Giám sát)

Giám sát re-bound paragraphSpacing of 15 text styles (Heading/2–4, Body/*, Caption/*) to Typography Configuration this
morning and asked for a sweep once groups A (#468) and B (#467) were in main (37c0a212).

- **Hash pass** (figma-kit, read-only): `code hashes --all --chunk=60` in 2 use_figma calls, then `status`. 101 / 115
  sets matched the lock, 14 differed.
- **Capture:** `mcp-capture/capture-template.js` in 4 groups (9 calls, made by a helper agent). Assembled from the
  helper's transcript only: `assemble.cjs` with the main transcript left out, since it is 245 MB. Each set was diffed
  against its stored entry.
- **Finding: the re-binding moved no contract.** The extractor drops the typography bindings of a text layer that has a
  text style, so a text style's paragraphSpacing variable never reaches a contract. What differed was other work:
  1. Description only (the resolved `c` colours are mode noise the hash ignores): Button/Flat, Chip/Normal,
     Chip/Number-Only, Scroll-Bar, Popover/Bulk-Action, Radio-Button/Radio-Mark.
  2. Matching code:
     - Body/Small text now carries letter spacing −0.12, the token's value (.Chip/Trailing, .Primitives/Popover/Label);
     - Dashboard Header's Breadcrumbs gap is 2 → 0, group B's change.
  3. Left out, Giám sát asks the user: Primitives/Popover/Item lost its Select-Control variant property, and with it
     Popover/Default and Popover/Manual-Add-New.
  4. Left out:
     - Chip/Advanced: 60 icons re-bound Content/Neutral/Strongest → On-White-Overlay/Strongest (Giám sát asks the
       user);
     - Checkbox/Mark Disabled × Select=No: Container Solid-Disabled → Checkbox/Background/Unselected/Default, against
       code, likely A1's State toggle. Sent to the Timeline session.
- **Merged** (approved by Giám sát): the 9 sets of kinds 1–2, replaced per set with each file's layout kept (figma-kit
  writeContract). `lock` rebuilt; `status` against the live hashes: 110 / 115, the 5 left out above still differ.
- **Chip/Advanced.** The user answered in Giám sát's chat: "Có chủ ý, code theo Figma". In this chat: "phần màu icon,
  chữ của chip advance là do bổ sung variant".
  - The 60 changes sit in the hidden Counter Badge (`Badge / Size=XSmall, Theme=On-Color, Background=Solid`). Its
    hidden Remove icon follows that Badge variant, which group B re-bound ("On-Color Remove").
  - Code already paints exactly this: badge.css:48 `[data-tone="on-color"][data-background="solid"]` icon and content
    = `content-on-white-overlay-strongest`. So no code change: Figma now matches code. Re-captured only.
  - `status`: 111 / 115. Checkbox/Mark goes to the Timeline session; Popover/Item, Popover/Default and Manual-Add-New
    wait for Popover/Item's Select-Control to be restored.
