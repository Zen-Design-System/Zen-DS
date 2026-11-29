import type { ParitySpec } from "../../../parity";

/*
 * The Dashboard Header examples (src/platform/examples/pages/dashboard-header): the control bar over the leave requests
 * table (Figma's default type), the navigation bar, the page title row and a row of your own.
 */
const search = { $: "Search", size: "md", placeholder: "Search leaves" };
const controls = [{ $: "Chip", variant: "advanced", children: "Status" }, { $: "Chip", variant: "advanced", children: "Type" }];
const actions = [{ $: "Button", level: "tertiary", children: "Export" }, { $: "Button", level: "primary", children: "Submit leave" }];
const trail = { $: "Breadcrumbs", items: [{ id: "home", label: "Home" }, { id: "leave", label: "Leave requests" }] };
const trailing = [
  { $: "AppShellAction", icon: "icon-calendar-line", "aria-label": "Notifications", count: 8 },
  { $: "AppShellAccount", name: "Alex Duong" },
];

export default {
  DashboardHeader: {
    base: { search, controls, subheading: "96 results", actions },
    slots: ["leading", "center", "trailing", "search", "controls", "actions"],
    cases: [
      { search: undefined, controls: undefined, actions: undefined, $label: "control bar: the count alone" },
      { search: undefined, controls: undefined, subheading: undefined, $label: "control bar: the actions alone" },
      { search: undefined, controls: undefined, subheading: undefined, actions: undefined, $label: "control bar: empty" },
      { subheading: { $: "strong", children: "12 of 96" }, $label: "control bar: a node count" },
      { subheading: 0, $label: "control bar: a zero count" },
      { type: "navigation", leading: trail, center: { $: "Search", size: "md", placeholder: "Search" }, trailing, $label: "navigation: trail, search, actions" },
      { type: "navigation", leading: trail, $label: "navigation: the trail alone" },
      { type: "navigation", trailing, $label: "navigation: no trail" },
      { type: "navigation", center: { $: "Search", size: "md" }, $label: "navigation: center alone" },
      { type: "main", title: "Leave requests", childTitle: "Design team", subheading: "Your team's time off, this quarter", actions: { $: "Button", level: "primary", children: "Submit leave" }, $label: "main: title, child title, description, actions" },
      { type: "main", title: "Leave requests", trailing: { $: "IconButton", icon: "icon-dots-horizontal-line", "aria-label": "More" }, actions: undefined, subheading: undefined, $label: "main: trailing" },
      { type: "main", title: "Leave requests", headingLevel: 2, $label: "main: heading level 2" },
      { type: "main", title: { $: "span", children: "Leave" }, childTitle: { $: "em", children: "Design" }, $label: "main: node titles" },
      { type: "main", search: undefined, controls: undefined, actions: undefined, subheading: undefined, $label: "main: no title" },
      { type: "main", title: "Leave", id: "title-row", class: "page-top", "data-testid": "main-row", "aria-label": "Page title", $label: "main: attributes reach the PageHeader" },
      { type: "custom", children: [{ $: "Segmented", "aria-label": "Period", options: [{ id: "week", label: "Week" }, { id: "month", label: "Month" }], defaultValue: "week" }, { $: "Text", children: "Sep 28 – Oct 4" }], $label: "custom: your own row" },
      { type: "custom", $label: "custom: empty" },
      { id: "bar", class: "toolbar", "data-testid": "control-bar", "aria-label": "Filters", role: "toolbar", $label: "attributes reach the root" },
    ],
  },
} satisfies ParitySpec;
