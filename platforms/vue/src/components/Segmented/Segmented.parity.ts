import type { ParitySpec } from "../../../parity";

const options = [
  { id: "overview", label: "Overview" },
  { id: "tokens", label: "Tokens" },
  { id: "components", label: "Components" },
];
const rich = [
  { id: "overview", label: "Overview", leading: "icon-table-line", badge: 2 },
  { id: "tokens", label: "Tokens", leading: "icon-image-line", badge: "4" },
  { id: "components", label: "Components", leading: "icon-list-line", disabled: true },
];

export default {
  Segmented: {
    base: { "aria-label": "Section", options },
    cases: [
      { value: "tokens", $label: "controlled" },
      { defaultValue: "components", $label: "uncontrolled from defaultValue" },
      { value: "none", $label: "controlled to no option" },
      { "aria-label": undefined, $label: "default name from the labels" },
      { options: rich, value: "overview", level: "primary", $label: "icons, counters, a disabled option" },
      { options: rich, value: "tokens", level: "black-overlay", $label: "counters on Black-Overlay" },
      { options: rich, value: "overview", level: "white-overlay", size: "sm", $label: "counters on White-Overlay" },
      { options: rich, value: "tokens", level: "overlay", disabled: true, $label: "overlay alias, all disabled" },
      {
        options: [{ id: "grid", label: null, leading: "icon-table-line", "aria-label": "Grid" }, { id: "list", label: "", leading: "icon-home-03-line", "aria-label": "List" }],
        $label: "icon-only options",
      },
      {
        options: [{ id: "a", label: "A", state: "hover" }, { id: "b", label: "B", state: "focused" }, { id: "c", label: "C", state: "disabled" }],
        value: "b",
        $label: "option states",
      },
      { fullWidth: true, value: "components", size: "small" },
      { class: "wide", "data-testid": "seg", id: "dropped", style: { opacity: 0.5 }, $label: "only class and data-* reach the root" },
      {
        options: undefined,
        children: [{ $: "SegmentedItem", selected: true, children: "Day" }, { $: "SegmentedItem", children: "Week" }, { $: "SegmentedItem", children: "Month", disabled: true }],
        $label: "SegmentedItem children",
      },
    ],
  },
  SegmentedItem: {
    base: { children: "Overview" },
    cases: [
      { selected: true, badge: 3, level: "primary" },
      { badge: 3 },
      { badge: "12", level: "black-overlay" },
      { badge: 3, level: "white-overlay", selected: true },
      { badge: 3, level: "overlay", selected: true },
      { badge: { $: "span", class: "custom", children: "New" }, $label: "badge as a node" },
      { leading: "icon-table-line", selected: true },
      { leading: { $: "Icon", name: "icon-table-line", decorative: true }, children: undefined, "aria-label": "Grid", $label: "icon only, named by aria-label" },
      { leading: "icon-table-line", children: "", "aria-label": "Grid", $label: "empty label: icon only" },
      { disabled: true, selected: true },
      { id: "s1", class: "seg", "data-testid": "item", style: { opacity: 0.5 }, title: "Overview tab", $label: "attributes reach the button" },
    ],
  },
} satisfies ParitySpec;
