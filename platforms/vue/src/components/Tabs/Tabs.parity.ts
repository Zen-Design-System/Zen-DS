import type { ParitySpec } from "../../../parity";

const items = [
  { id: "overview", label: "Overview" },
  { id: "activity", label: "Activity", badge: 3 },
  { id: "members", label: "Members", icon: "icon-user-circle-line", badge: 12 },
  { id: "billing", label: "Billing", disabled: true },
];

export default {
  Tabs: {
    base: { items, "aria-label": "Project sections" },
    cases: [
      { value: "activity", $label: "controlled" },
      { defaultValue: "members", $label: "uncontrolled from defaultValue" },
      { value: "none", $label: "controlled to no tab" },
      { idPrefix: "project", value: "members", $label: "idPrefix: the tabs control their panels" },
      {
        items: [{ id: "billing", label: "Billing", disabled: true }, { id: "home", icon: "icon-home-03-line" }, { id: "bell", icon: "icon-calendar-line", "aria-label": "Alerts", badge: "9+" }],
        $label: "icon-only tabs; the first enabled tab is selected",
      },
      { size: "lg", variant: "subtle", fullWidth: true, value: "members" },
      { class: "wide", "data-testid": "tabs", id: "dropped", style: { opacity: 0.5 }, $label: "only class and data-* reach the root" },
      {
        items: undefined,
        children: [
          { $: "TabItem", value: "general", label: "General" },
          { $: "TabItem", value: "members", label: "Members", badge: 4, icon: "icon-user-circle-line" },
          { $: "TabItem", label: "Billing", disabled: true },
          { $: "TabItem", value: "alerts", icon: "icon-calendar-line", "aria-label": "Alerts" },
        ],
        $label: "TabItem children",
      },
      {
        items: undefined,
        defaultValue: "b",
        idPrefix: "kids",
        children: [{ $: "TabItem", value: "a", label: "A" }, { $: "TabItem", value: "b", label: "B" }],
        $label: "TabItem children, uncontrolled, with panels",
      },
    ],
  },
  TabItem: {
    base: { label: "Overview" },
    cases: [
      { icon: "icon-home-03-line", badge: 3, selected: true },
      { label: undefined, icon: "icon-home-03-line", "aria-label": "Home", $label: "icon only" },
      { icon: { $: "Icon", name: "icon-calendar-line" }, $label: "icon as a node" },
      { label: { $: "strong", children: "Bold" }, $label: "label as a node: no reserve copy" },
      { label: 5, $label: "a number label" },
      { label: "", icon: "icon-home-03-line", $label: "empty label: icon only" },
      { badge: "", $label: "empty badge: none" },
      { badge: 0, $label: "badge 0 shows" },
      { disabled: true },
      { value: "overview", $label: "value is not an attribute" },
      { id: "t1", "aria-controls": "p1", class: "wide", "data-testid": "tab", style: { opacity: 0.5 }, type: "submit", $label: "attributes reach the button" },
    ],
  },
  TabPanel: {
    base: { idPrefix: "settings", id: "general", children: "General settings" },
    cases: [
      { children: { $: "p", children: "Plan and invoices." } },
      { hidden: false },
      { class: "pad", "data-testid": "panel", style: { opacity: 0.5 }, title: "dropped", $label: "only class and data-* reach the root" },
    ],
  },
} satisfies ParitySpec;
