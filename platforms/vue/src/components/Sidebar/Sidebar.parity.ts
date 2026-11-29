import type { ParitySpec } from "../../../parity";

const noop = () => undefined;

/*
 * The playground's Sidebar (sidebar page): the Basic panel with two sections, a counter, a dot, a group with children, a
 * trailing slot and a disabled row. Item icons are names (a data object holds no fixture node); the workspace rail's
 * avatars are names too. The collapsed rail's tooltips, the workspace switcher's Popover and the flyout's focus return
 * only happen in the browser (tests/vue-behaviour/scenarios/app-shell.tsx).
 */
const sections = [
  { items: [
    { id: "dashboard", label: "Dashboard", icon: "icon-home-03-line" },
    { id: "inbox", label: "Inbox", counter: 12, icon: "icon-message-chat-circle-line" },
    { id: "activity", label: "Activity", notificationDot: true, icon: "icon-calendar-line" },
  ] },
  { label: "Projects", action: "New", items: [
    { id: "design-system", label: "Design system", dropdown: true, icon: "icon-table-line", children: [{ id: "ds-components", label: "Components" }, { id: "ds-tokens", label: "Tokens", counter: "3" }] },
    { id: "website", label: "Website", icon: "icon-link-01-line", trailingAction: "⌘W" },
    { id: "archive", label: "Archive (read-only)", disabled: true, icon: "icon-file-doc-line" },
  ] },
];
const linked = [{ items: [
  { id: "home", label: "Home", href: "/home", icon: "icon-home-03-line" },
  { id: "members", label: "Members", href: "/members", selected: true, icon: "icon-user-circle-line" },
  { id: "billing", label: "Billing", href: "/billing", disabled: true, icon: "icon-building-02-line" },
] }];
const states = [{ items: [
  { id: "hover", label: "Hover", state: "hover", icon: "icon-home-03-line" },
  { id: "focus", label: "Focus", state: "focus", theme: "accent", active: true, icon: "icon-home-03-line" },
  { id: "zero", label: "Zero", counter: 0, icon: "icon-home-03-line" },
  { id: "blank", label: "Blank", counter: " ", icon: "icon-home-03-line" },
  { id: "plain", label: "No icon", notificationDot: true },
  { id: "data", label: "Data", "data-testid": "row", icon: "icon-home-03-line" },
] }];
const brand = { logo: { $: "strong", children: "Northwind" }, logoCollapsed: { $: "span", children: "N" }, productName: "Studio" };
const footer = [
  { $: "button", type: "button", children: [{ $: "Icon", name: "icon-calendar-line", size: "base" }, { $: "span", children: "Feedback" }] },
  { $: "button", type: "button", "aria-current": "page", children: [{ $: "Icon", name: "icon-home-03-line", size: "base" }, { $: "span", children: "Download" }] },
];
const rows = [
  { $: "SidebarMenuItem", id: "home", label: "Home", icon: "icon-home-03-line" },
  { $: "SidebarMenuItem", id: "team", label: "Team", icon: "icon-user-circle-line", children: [{ $: "SidebarMenuItem", id: "members", label: "Members" }, { $: "SidebarMenuItem", id: "roles", label: "Roles" }] },
];
const workspaceItems = [
  { id: "workspace-a", label: "Workspace A", icon: "icon-home-03-line" },
  { id: "workspace-b", label: "Workspace B", selected: true, icon: "icon-user-circle-line" },
];
const subItems = [
  { id: "sub-components", label: "Components", icon: "icon-table-line", selected: true },
  { id: "sub-tokens", label: "Tokens", icon: "icon-home-03-line", counter: 8 },
  { id: "sub-changelog", label: "Changelog", icon: "icon-calendar-line", notificationDot: true },
];

export default {
  Sidebar: {
    slots: ["brand", "logo", "logoCollapsed", "search", "searchCollapsed", "footer", "subHeader", "workspaceBrand", "workspaceFooter", "workspaceAction", "headerAction", "subMenu"],
    base: { sections, ...brand, onCollapsedChange: noop },
    // `linkAs` takes a component (the router's link); a fixture value cannot be one, so a tag name shows the swap.
    cases: [
      { selectedId: "ds-tokens", $label: "selectedId opens the group that holds it" },
      { selectedId: "inbox", collapsed: true, $label: "selectedId on the rail" },
      { collapsed: true, $label: "the rail: names with counts, a dot for the counter, the default Search button" },
      { onCollapsedChange: undefined, $label: "no collapse control without a handler" },
      { collapsed: true, onCollapsedChange: undefined, $label: "a rail without a handler" },
      { sections: states, $label: "item states, themes and counters" },
      { sections: states, collapsed: true, $label: "item states on the rail" },
      { sections: linked, $label: "items with href are links" },
      { sections: linked, linkAs: "span", selectedId: "home", $label: "linkAs: a tag in place of <a>" },
      { search: { $: "div", role: "search", children: "Search" }, $label: "the Search slot" },
      { search: { $: "div", role: "search", children: "Search" }, collapsed: true, $label: "the rail's Search button" },
      { search: { $: "div", role: "search", children: "Search" }, searchCollapsed: { $: "button", type: "button", children: "Back" }, collapsed: true, $label: "searchCollapsed" },
      { footer, $label: "footer buttons" },
      { footer, collapsed: true, $label: "footer buttons on the rail" },
      { footer: [{ $: "SidebarMenuItem", id: "help", label: "Help", icon: "icon-calendar-line" }], selectedId: "help", $label: "a footer SidebarMenuItem" },
      { subHeader: { $: "SidebarSubHeader", title: "Website" }, $label: "subHeader" },
      { logo: undefined, logoCollapsed: undefined, productName: undefined, $label: "no brand slots" },
      { brand: { $: "strong", children: "Acme" }, $label: "a custom brand and the collapse control after it" },
      { brand: { $: "strong", children: "Acme" }, collapsed: true, $label: "a custom brand on the rail gives way to logoCollapsed" },
      { brand: [{ $: "span", children: "A" }, { $: "strong", children: "Acme" }], logoCollapsed: undefined, collapsed: true, onCollapsedChange: undefined, $label: "a custom brand on the rail without logoCollapsed" },
      { sections: [], children: [...rows, { $: "p", children: "Other content" }, { $: "SidebarMenuSection", label: "Settings", children: [{ $: "SidebarMenuItem", id: "billing", label: "Billing", icon: "icon-building-02-line" }] }, rows[0]], $label: "Body-Content rows, sections and other content" },
      { sections: [], children: rows, selectedId: "roles", $label: "Body-Content rows: selectedId opens a slot group" },
      { sections: [], children: rows, collapsed: true, $label: "Body-Content rows on the rail" },
      { subMenu: { $: "SidebarSubMenu", items: subItems }, subMenuLabel: "Projects", $label: "the flyout" },
      { subMenu: { $: "SidebarSubMenu", items: subItems }, $label: "the flyout, default label" },
      { variant: "workspace", workspaceItems, $label: "workspace: rail, switcher" },
      { variant: "workspace", workspaceItems, workspaceBrand: { $: "span", children: "Z" }, workspaceFooter: { $: "span", children: "Me" }, workspaceAction: { $: "button", type: "button", children: "Add" }, headerAction: { $: "button", type: "button", children: "Settings" }, railBackground: "inverse", $label: "workspace: every slot" },
      { variant: "workspace", workspaceItems: [workspaceItems[0]], $label: "workspace: one workspace, the switcher is disabled" },
      { variant: "workspace", workspaceItems, workspaceBar: false, $label: "workspace without the rail" },
      { variant: "workspace", workspaceItems, brand: { $: "strong", children: "Acme" }, collapsed: true, $label: "workspace: a custom brand, never collapsed" },
      { variant: "workspace", subMenu: { $: "SidebarSubMenu", items: subItems }, $label: "workspace: no items, the flyout" },
      { variant: "small-density", collapsed: true },
      { "aria-label": "Product", class: "app-nav", "data-testid": "nav", id: "dropped", $label: "only class and data-* reach the root" },
      { variant: "workspace", workspaceItems, "aria-label": "Spaces", class: "app-nav", "data-testid": "nav", $label: "workspace: class and data-*" },
    ],
  },
  SidebarMenuItem: {
    base: { id: "inbox", label: "Inbox", icon: "icon-message-chat-circle-line" },
    cases: [
      { counter: 3 },
      { counter: { $: "em", children: "new" }, $label: "counter as a node" },
      { trailingAction: { $: "Icon", name: "icon-calendar-line", size: "base", decorative: true }, $label: "trailing slot" },
      { trailingAction: "⌘I", $label: "trailing text" },
      { icon: { $: "Avatar", size: "xs", alt: "Ava Chen" }, $label: "icon as a node" },
      { icon: undefined, notificationDot: true, $label: "a dot without an icon" },
      { href: "/inbox", $label: "a link" },
      { href: "/inbox", disabled: true, $label: "a disabled link stays a button" },
      { children: [{ $: "SidebarMenuItem", id: "unread", label: "Unread" }, { $: "SidebarMenuItem", id: "flagged", label: "Flagged", selected: true }], $label: "nested rows open on a selected child" },
      { children: [{ $: "SidebarMenuItem", id: "unread", label: "Unread" }], $label: "nested rows, closed" },
      { selected: true, active: false, $label: "selected wins over active" },
      { class: "dropped", "data-testid": "inbox", $label: "data-* reach the group" },
    ],
  },
  SidebarMenuSection: {
    slots: ["action"],
    base: { label: "Projects", children: [{ $: "SidebarMenuItem", id: "website", label: "Website", icon: "icon-link-01-line" }] },
    cases: [
      { action: { $: "button", type: "button", children: "New" }, $label: "with an action" },
      { label: undefined, $label: "no title" },
      { "data-testid": "projects", id: "dropped", $label: "data-* only" },
    ],
  },
  SidebarSubHeader: {
    base: { title: "Website" },
    cases: [
      { onBack: noop, backLabel: "All projects" },
      { headingLevel: 3 },
      { title: { $: "em", children: "Website" }, $label: "title as a node" },
      { class: "level", "data-testid": "sub", id: "dropped", $label: "class and data-*" },
    ],
  },
  SidebarSubMenu: {
    slots: ["search"],
    base: { items: subItems },
    cases: [
      { search: { $: "div", role: "search", children: "Search projects" } },
      { items: undefined, sections, $label: "sections" },
      { items: undefined, $label: "empty" },
      { children: [{ $: "SidebarMenuItem", id: "new", label: "New", icon: "icon-home-03-line" }, { $: "p", children: "Hint" }, { $: "SidebarMenuItem", id: "more", label: "More" }], $label: "slot rows and other content" },
      { class: "flyout", "data-testid": "sub", id: "dropped", $label: "class and data-*" },
    ],
  },
} satisfies ParitySpec;
