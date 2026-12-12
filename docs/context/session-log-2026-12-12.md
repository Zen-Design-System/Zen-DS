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
