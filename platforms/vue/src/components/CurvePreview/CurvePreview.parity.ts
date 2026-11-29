import type { ParitySpec } from "../../../parity";

/*
 * The Curve Preview playground: Type Spring (bounce 0.3, the Bounce slider beside it), Bounce sets 0.7. The matrix adds
 * each type; the cases cover the Bounce setting across its range (an ease curve ignores it), the name and the
 * attributes (only data-* reach the root, as React's dataAttributes).
 */
export default {
  CurvePreview: {
    base: { type: "spring", bounce: 0.3 },
    cases: [
      { bounce: undefined, $label: "spring: its own default bounce" },
      { type: "bounce", bounce: 0.7 },
      { type: "bounce", bounce: undefined, $label: "bounce: its own default bounce" },
      { bounce: 0, $label: "bounce 0: critically damped" },
      { bounce: 0.9 },
      { bounce: 1.4, $label: "bounce above 1 clamps" },
      { bounce: -0.5, $label: "bounce below 0 clamps" },
      { type: "ease-out", bounce: 0.7, $label: "ease-out ignores bounce" },
      { type: "ease-in-out", bounce: undefined },
      { "aria-label": "Panel transition" },
      { class: "preview", style: { width: "240px" }, "data-testid": "curve", id: "dropped", title: "dropped", $label: "class, style and data-* on the root" },
    ],
  },
} satisfies ParitySpec;
