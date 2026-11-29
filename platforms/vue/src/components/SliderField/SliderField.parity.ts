import type { ParitySpec } from "../../../parity";

/* The Slider Field playground (PlatformExamples "slider-field"): "Overlay Opacity", 0 … 1 in steps of 0.01. */
export default {
  SliderField: {
    base: { label: "Overlay Opacity", value: 0.4, min: 0, max: 1, step: 0.01 },
    cases: [
      { value: undefined, $label: "uncontrolled: starts at min" },
      { value: undefined, defaultValue: 0.333, $label: "uncontrolled: the default snaps to the step" },
      { value: undefined, defaultValue: 4, $label: "uncontrolled: the default clamps to max" },
      { value: 3, $label: "controlled: clamps to max" },
      { value: -1, $label: "controlled: clamps to min" },
      { value: 0.257, $label: "controlled: not snapped" },
      { label: "Duration", value: 240, min: 0, max: 1000, step: 10, formatValue: (value: number) => `${value} ms`, $label: "formatValue" },
      { label: "Offset X", value: 12, min: -100, max: 100, step: 1, $label: "a step of 1" },
      { label: "Scale", value: 1.5, min: 0, max: 4, step: 0.5, $label: "a step of 0.5" },
      { min: 5, max: 5, value: 5, $label: "min equals max" },
      { label: { $: "strong", children: "Opacity" }, $label: "a node label: named by the label's id" },
      { label: { $: "strong", children: "Opacity" }, "aria-label": "Layer opacity", $label: "a node label with aria-label" },
      { "aria-label": "Layer opacity", $label: "aria-label wins over the label" },
      { disabled: true, theme: "accent", size: "sm", $label: "disabled accent small" },
      { size: "small", $label: "Figma size spelling" },
      { class: "inspector-row", "data-testid": "opacity", id: "ignored", title: "ignored", $label: "only data-* reach the root" },
    ],
  },
} satisfies ParitySpec;
