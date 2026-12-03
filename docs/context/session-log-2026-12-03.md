# Session log — 2026-12-03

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
