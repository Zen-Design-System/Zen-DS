import type { ParitySpec } from "../../../parity";

const percent = (value: number) => `${value}%`;

export default {
  Slider: {
    base: { "aria-label": "Volume" },
    cases: [
      { value: 30, $label: "controlled value" },
      { defaultValue: 20, $label: "uncontrolled defaultValue" },
      { value: 150, $label: "value above max clamps" },
      { value: -5, $label: "value below min clamps" },
      { value: 2.5, min: 0, max: 10, step: 0.5 },
      { min: 10, max: 10, $label: "min = max: ratio 0" },
      { showLimits: true, min: 0, max: 200, value: 40 },
      { valueText: percent, value: 40, $label: "valueText" },
      { icon: false },
      { icon: { $: "Icon", name: "icon-check-line" } },
      { icon: "icon-star-01-solid", size: "lg", theme: "white" },
      { theme: "white", size: "sm", $label: "white at small draws neutral" },
      { theme: "white", size: "small", icon: "icon-check-line", $label: "small hides the icon" },
      { disabled: true, value: 70 },
      { "aria-label": undefined, "aria-labelledby": "volume-label" },
      { class: "wide", "data-testid": "volume", id: "dropped", title: "dropped" },
    ],
  },
} satisfies ParitySpec;
