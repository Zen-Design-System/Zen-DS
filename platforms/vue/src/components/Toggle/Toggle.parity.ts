import type { ParitySpec } from "../../../parity";

// The playground's Toggle: "Enable notifications", an optional caption, xlarge with an icon in its dot (core icons only:
// a lazy icon puts a per-run Suspense trace in React's server HTML).
const caption = "Receive updates for this workspace.";

export default {
  ToggleButton: {
    base: { "aria-label": "Notifications" },
    cases: [
      { checked: false, $label: "controlled off" },
      { defaultChecked: false, $label: "uncontrolled off" },
      { checked: false, defaultChecked: true, $label: "checked wins over defaultChecked" },
      { size: "xl", icon: "icon-face-smile-line", $label: "xlarge, an icon name in its dot" },
      { size: "xlarge", checked: true, icon: { $: "Icon", name: "icon-face-smile-line", size: "sm" }, $label: "xlarge, a node in its dot" },
      { size: "lg", icon: "icon-face-smile-line", $label: "an icon below xlarge is left out" },
      { disabled: true, $label: "disabled" },
      { disabled: true, checked: true, $label: "disabled on" },
      { state: "disabled", checked: true, $label: "state disabled on" },
      { state: "hover", checked: true, $label: "hover on" },
      { name: "notify", value: "yes", id: "notify-switch", required: true, $label: "form attributes go to the input" },
      { "aria-label": undefined, "aria-labelledby": "notify-label", "aria-describedby": "notify-help", $label: "named by another element" },
      { class: "wide", style: { marginTop: "4px" }, "data-testid": "switch", title: "Notifications", $label: "class on the switch, the rest on the input" },
    ],
  },
  Toggle: {
    base: { label: "Enable notifications" },
    cases: [
      { caption, $label: "caption" },
      { caption, bold: true, theme: "toggle-first", $label: "toggle-first with caption, bold" },
      { size: "xlarge", icon: "icon-settings-03-line", checked: true, $label: "xlarge with an icon, on" },
      { size: "medium", checked: false, $label: "medium, controlled off" },
      { checked: false, defaultChecked: true, $label: "checked wins over defaultChecked" },
      { disabled: true, $label: "disabled" },
      { disabled: true, checked: true, caption, $label: "disabled on, caption" },
      { state: "hover", checked: true, $label: "hover on" },
      { label: { $: "strong", children: "Rich label" }, "aria-label": "Rich label", $label: "node label, aria-label" },
      { label: { $: "strong", children: "Rich label" }, $label: "node label, no name" },
      { caption: { $: "em", children: "Node caption" }, $label: "node caption" },
      { "aria-label": "Notifications", $label: "a text label wins over aria-label" },
      { "aria-describedby": "toggle-help", name: "notify", value: "on", id: "notify-switch", $label: "attributes go to the switch and input" },
      { class: "row", style: { marginTop: "4px" }, "data-testid": "toggle", $label: "class on the label, the rest on the input" },
    ],
  },
} satisfies ParitySpec;
