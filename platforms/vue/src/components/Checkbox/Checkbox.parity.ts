import type { ParitySpec } from "../../../parity";

// The playground's Checkbox: "Include source maps", an optional caption.
const caption = "Useful for debugging production builds.";

export default {
  Checkbox: {
    base: { label: "Include source maps" },
    cases: [
      { checked: false, $label: "controlled off" },
      { checked: false, defaultChecked: true, $label: "checked wins over defaultChecked" },
      { checked: true, indeterminate: true, $label: "indeterminate while checked" },
      { caption, $label: "caption" },
      { checkSide: "right", caption, bold: true, checked: true, $label: "right side, caption, bold, on" },
      { label: undefined, $label: "no label: Figma's placeholder" },
      { label: undefined, "aria-label": "Select row", $label: "mark only, named" },
      { label: undefined, "aria-label": "Select row", caption, $label: "no label, a caption" },
      { "aria-label": "Include maps", $label: "aria-label wins on the input" },
      { label: { $: "strong", children: "Rich label" }, $label: "node label" },
      { caption: { $: "em", children: "Node caption" }, $label: "node caption" },
      { label: "", $label: "empty label" },
      { name: "maps", value: "yes", $label: "name and value" },
      { state: "disabled", checked: true, $label: "state disabled, on" },
      { disabled: true, indeterminate: true, $label: "disabled, indeterminate" },
      { state: "focus", checked: true, $label: "focus, on" },
      { class: "option", style: { marginTop: "4px" }, id: "dropped", title: "dropped", "data-testid": "maps", $label: "only class and data-* reach the root" },
    ],
  },
  CheckboxMarkIndicator: {
    cases: [
      { checked: true, indeterminate: true, $label: "indeterminate while checked" },
      { checked: true, disabled: true, $label: "disabled, on" },
      { class: "mark", style: { marginTop: "4px" }, id: "dropped", "data-testid": "mark", $label: "only class and data-* reach the root" },
    ],
  },
} satisfies ParitySpec;
