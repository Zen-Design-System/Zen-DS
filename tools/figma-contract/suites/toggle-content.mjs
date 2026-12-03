// Figma .Primitives/Toggle/Content 1526:5945 (docs/figma-contracts/segmented-toggle-badge-avatarstack.json): State ×
// Bold, the Label over the Subtext (Spacing/Gap/3XSmall). Code has no component of its own for it: it is Toggle's
// `.zen-toggle__content`, so each variant renders a Toggle (`bold`, `state`, the Subtext as `caption`, texts read from
// the variant) and is measured from the content. The primitive FILLs a 263px frame, code's the Toggle row, so widths
// are not asserted; heights, offsets, text styles and colours are.
import { child } from "./_chart-shared.mjs";

export default {
  contract: "docs/figma-contracts/segmented-toggle-badge-avatarstack.json",
  setId: "1526:5945",
  kind: "stbToggle",
  root: ".zen-toggle__content",
  cases: (vp, { spec }) => ({
    label: child(spec, "Label")?.txt,
    caption: child(spec, "Subtext")?.hidden ? undefined : child(spec, "Subtext")?.txt,
    bold: vp.Bold === "Yes",
    state: vp.State === "Disabled" ? "disabled" : undefined,
  }),
  // The Subtext is Caption/Regular 11/16, as every Toggle (1526:5703) variant draws it (the primitive matches since 2026-12-03).
  map: [
    { figma: "", dom: ":root", check: ["h"] },
    { figma: "Label", dom: ".zen-toggle__label", check: ["h", "x", "y", "text"] },
    { figma: "Subtext", dom: ".zen-toggle__caption", check: ["h", "x", "y", "text"] },
  ],
};
