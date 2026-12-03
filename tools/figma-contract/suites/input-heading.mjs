// Figma Input/Heading 694:13062 (docs/figma-contracts/input-search.json): Size H1–H3 × 7 statuses.
// The root keeps the heading's line box (Input/Size/Heading-H*); the Container is the native input, which sits 8px
// (Spacing/Padding/XSmall) outside it on every side except in Inputted-Multi-Line. Default/Hover/Focus show the
// placeholder, so their text style and colour are read from ::placeholder; Focus/Typing check the caret (Cursor).
const typed = (vp) => /^(Typing|Inputted)/.test(vp.Status);
export default {
  contract: "docs/figma-contracts/input-search.json",
  setId: "694:13062",
  kind: "headingField",
  root: ".zen-heading-field",
  // Inputted-Multi-Line renders the `multiline` variant (auto-growing textarea); every other status the single-line input.
  cases: (vp) => ({ headingSize: vp.Size.toLowerCase(), status: vp.Status.toLowerCase(), value: typed(vp) ? "Heading" : "", multiline: vp.Status === "Inputted-Multi-Line" || undefined }),
  figmaExceptions: [
    // Browser, not Figma: Chrome forces `line-height: initial !important` on input::placeholder (author !important cannot
    // override it). Measured: the placeholder glyphs sit on the same pixel rows as typed text, so only the reported value differs.
    // Pinned to the Dashboard Heading/1–3 size and tracking (variables export 2026-09-28).
    ...[["H1", "28px", "-0.84px"], ["H2", "25px", "-0.75px"], ["H3", "22px", "-0.66px"]].map(([Size, size, ls]) => ({
      vp: { Size }, layer: "Container/Heading", prop: "text", code: `Inter 600 ${size}/normal ls=${ls} none`,
      note: "Chrome forces line-height: initial on input::placeholder; placeholder glyphs render on the same rows as typed text.",
    })),
  ],
  map: [
    { figma: "", dom: ":root", check: ["size"] },
    { figma: "Container", dom: ".zen-heading-field__native", check: ["size", "x", "y", "fill", "radius"] },
    { figma: "Container/Heading", dom: ".zen-heading-field__native", check: ["text"], when: typed },
    { figma: "Container/Heading", dom: ".zen-heading-field__native::placeholder", check: ["text"], when: (vp) => !typed(vp) },
    { figma: "Container/Cursor", dom: ".zen-heading-field__native", check: ["fill"], fillVia: "caret", when: (vp) => vp.Status === "Focus" || vp.Status === "Typing" },
  ],
};
