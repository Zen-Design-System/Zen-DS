import type { ParitySpec } from "../../../parity";

/*
 * The Color Picker page's playground draws ColorPicker under ColorField: value `#1F6FEB`, the six saved colours on. Here
 * the picker is inline (no close handler, no anchor) unless a case gives it one. The matrix adds each `format` (controlled)
 * and `defaultFormat`, and `open={false}`; the cases cover the value's spellings, greys and white (the hue kept, the dark
 * check), the saved row, the name, the popover form and the attributes (only data-* reach the root).
 */
const noop = () => {};
const palette = ["#1F6FEB", "#0E9F8E", "#2E9E4F", "#E07B12", "#E5533D", "#8E44C4"];

export default {
  ColorPicker: {
    base: { defaultValue: "#1F6FEB", savedColors: palette },
    cases: [
      { value: "#0E9F8E", $label: "controlled value: its saved colour is checked" },
      { value: "#16e", $label: "3-digit lowercase value" },
      { value: "not a colour", $label: "a value that is no colour reads as black" },
      { defaultValue: undefined, savedColors: undefined, $label: "no value: black, no saved row" },
      { defaultValue: "#808080", format: "hsb", $label: "a grey: hue 0, saturation 0" },
      { defaultValue: "#FFFFFF", savedColors: ["#FFFFFF", "#000000", "#FFD60A"], $label: "light saved colours take the dark check" },
      { savedColors: [], $label: "empty saved list: no row" },
      { savedColors: ["#fff", "red", "#12345", "1F6FEB"], $label: "saved colours: normalised, the invalid dropped" },
      { defaultValue: "#123456", $label: "a value outside the saved list: none checked" },
      { value: "#FF6FEB", format: "rgb" },
      { value: "#E07B12", format: "hsl" },
      { value: "#000000", format: "hsl", $label: "black in HSL" },
      { defaultFormat: "rgb", format: undefined, $label: "uncontrolled format" },
      { "aria-label": "Brand colour" },
      { "aria-label": "Brand colour", "aria-labelledby": "brand-label", $label: "aria-labelledby wins over aria-label" },
      { onClose: noop, $label: "popover: a dialog under the anchor" },
      { onOpenChange: noop, "aria-label": "Accent", $label: "popover with onOpenChange" },
      { anchorRef: { current: null }, $label: "an anchor alone makes it a popover" },
      { onClose: noop, open: false, $label: "closed popover renders nothing" },
      { class: "picker", "data-testid": "picker", id: "dropped", title: "dropped", $label: "class and data-* on the root" },
    ],
  },
} satisfies ParitySpec;
