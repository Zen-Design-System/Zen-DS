// Figma Primitives/Table/Cell/Photo-Cell 1603:4668 (docs/figma-contracts/table-cells.json): Bold × Subtext, a column with
// `content: "photo"`. The Photo is Avatar/Single Square · Photo · Subtle (since 2026-12-03, as code draws it): XSmall
// (Image-Size/XSmall 24, Corner-Radius/XSmall) on one line and Small (32, Corner-Radius/Small) over a Subtext, centred on
// the Text-Cell, Spacing/Gap/Small before it: its 1px OUTSIDE Border/Inverse ring (code: a box-shadow ring) and the
// picture's 1px INSIDE Border/Neutral/Subtle stroke. Focus-Ring, initials and Status stay hidden. The Text-Cell's checks
// are shared (_table-shared.mjs).
import { mediaSuite, PHOTO } from "./_table-shared.mjs";

export default mediaSuite({
  setId: "1603:4668",
  content: "photo",
  media: () => PHOTO,
  visual: [
    { figma: "Photo", dom: ".zen-avatar", check: ["size", "x", "y", "fill", "radius"] },
    { figma: "Photo", dom: ".zen-avatar", check: ["stroke"], strokeVia: "shadow" },
    { figma: "Photo > Image", dom: ".zen-avatar__inner::after", check: ["size", "stroke", "radius"] },
    { figma: "Photo > Image", dom: ".zen-avatar__inner", check: ["image"] },
    { figma: "Photo > Focus-Ring", dom: ".zen-avatar::before", check: [] },
    { figma: "Photo > Text", dom: ".zen-avatar__initials", check: [] },
    { figma: "Photo > Status", dom: ".zen-avatar__status", check: [] },
  ],
});
