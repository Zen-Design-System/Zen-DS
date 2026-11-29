import type { ParitySpec } from "../../../parity";

/*
 * ColorSwatch has no playground of its own: the Color Picker page shows it beside ColorField's value (`#1F6FEB`). The
 * matrix adds each size spelling; the cases cover a token colour, the accessible name and the attributes React spreads
 * on the root.
 */
export default {
  ColorSwatch: {
    base: { color: "#1F6FEB" },
    cases: [
      { color: "var(--zen-color-background-support-blue-solid)", $label: "a token colour" },
      { color: "transparent", size: "lg", $label: "transparent (an empty field)" },
      { "aria-label": "Brand colour, #1F6FEB", $label: "named: role img" },
      { "aria-label": "", $label: "empty name: decorative" },
      { role: "presentation", "aria-hidden": false, $label: "own role and aria-hidden give way to the component's" },
      { "aria-label": "Brand", role: "button", $label: "named: role img wins over the caller's" },
      { style: { marginInlineStart: "4px", "--zen-swatch-color": "red" }, $label: "style merges; the colour wins" },
      { class: "chip", id: "brand", title: "Brand colour", "data-testid": "swatch", tabIndex: -1, $label: "attributes reach the root" },
    ],
  },
} satisfies ParitySpec;
