import type { ParitySpec } from "../../../parity";

// The playground's first option: a radio of the "token-source" group.
const caption = "Recommended for component consumers.";

export default {
  RadioButton: {
    base: { label: "Use semantic tokens", name: "token-source", value: "semantic" },
    cases: [
      { checked: false, $label: "controlled off" },
      { checked: false, defaultChecked: true, $label: "checked wins over defaultChecked" },
      { caption, $label: "caption" },
      { radioSide: "right", caption, bold: true, checked: true, $label: "right side, caption, bold, on" },
      { label: undefined, $label: "no label: Figma's placeholder" },
      { label: undefined, "aria-label": "Semantic tokens", $label: "mark only, named" },
      { label: undefined, "aria-label": "Semantic tokens", caption, $label: "no label, a caption" },
      { "aria-label": "Semantic", $label: "aria-label wins on the input" },
      { label: { $: "strong", children: "Rich label" }, $label: "node label" },
      { caption: { $: "em", children: "Node caption" }, $label: "node caption" },
      { label: "", $label: "empty label" },
      { name: undefined, value: undefined, $label: "no name or value" },
      { state: "disabled", checked: true, $label: "state disabled, on" },
      { disabled: true, defaultChecked: true, $label: "disabled, default on" },
      { class: "option", style: { marginTop: "4px" }, id: "dropped", title: "dropped", "data-testid": "semantic", $label: "only class and data-* reach the root" },
    ],
  },
} satisfies ParitySpec;
