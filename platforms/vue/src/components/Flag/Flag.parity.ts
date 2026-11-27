import type { ParitySpec } from "../../../parity";

// The flags load on first use in the browser: a server render draws the Neutral/Subtle placeholder circle.
export default {
  Flag: {
    // The docs' use: a small flag beside a country name (decorative).
    base: { name: "Vietnam" },
    cases: [
      { $label: "standalone, named", name: "United Kingdom", label: "United Kingdom" },
      { name: "Japan", size: "sm" },
      { $label: "SVG attributes and listeners reach the <svg>", class: "picker-flag", style: { marginInlineEnd: "4px" }, id: "flag-vn", "data-testid": "flag" },
      { $label: "own attributes win", "data-size": "huge", viewBox: "0 0 10 10", focusable: "true", role: "presentation" },
    ],
  },
} satisfies ParitySpec;
