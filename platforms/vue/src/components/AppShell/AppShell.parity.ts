import type { ParitySpec } from "../../../parity";

const noop = () => undefined;

/*
 * The app-shell examples' frame: a Sidebar, a header (a trail, an action and the account, the page's own PageHeader) and
 * the page. On the server the shell has not measured itself, so it draws the desktop structure (no provider breakpoint,
 * no window); `layout` forces the others. The drawer, the modal side panel and the phone trail are opened in the browser
 * (tests/vue-behaviour/scenarios/app-shell.tsx).
 */
const sections = [
  { items: [{ id: "home", label: "Home", icon: "icon-home-03-line" }, { id: "members", label: "Members", icon: "icon-user-circle-line", counter: 4 }] },
  { label: "Settings", items: [{ id: "billing", label: "Billing", icon: "icon-building-02-line" }] },
];
const sidebar = { $: "Sidebar", sections, selectedId: "members" };
const trail = { $: "Breadcrumbs", items: [{ id: "home", label: "Home" }, { id: "members", label: "Members" }] };
const header = {
  $: "AppShellHeader",
  leading: trail,
  actions: [
    { $: "AppShellAction", icon: "icon-calendar-line", "aria-label": "Notifications", count: 12 },
    { $: "AppShellAccount", name: "Ava Chen" },
  ],
  main: { $: "PageHeader", title: "Members" },
};
const pane = (title: string) => ({ $: "AppShellPane", title, children: { $: "p", children: `${title} contents` } });
const topNavigation = { $: "TopNavigation", title: "Members" };
const bottomNavigation = { $: "BottomNavigation", items: [{ id: "home", label: "Home", icon: "icon-home-03-line" }, { id: "members", label: "Members", icon: "icon-user-circle-line" }], value: "home" };
const sidePanel = { $: "SidePanel", title: "Details", children: { $: "p", children: "Ava Chen" } };

export default {
  AppShell: {
    slots: ["sidebar", "header", "leadingPane", "trailingPane", "sidePanel", "progress", "floatingActions", "banner", "topNavigation", "hero", "backdrop", "bottomNavigation", "actionBar"],
    base: { sidebar, header, children: { $: "p", children: "Page" } },
    // `layout` is "auto" | AppShellLayout in the props docs (no literal union for the matrix): the cases name each one.
    cases: [
      { layout: "desktop", mainId: "page", $label: "desktop, the skip link to mainId" },
      { layout: "drawer", $label: "drawer: the menu button, no Sidebar beside the page" },
      { layout: "drawer", navOpen: true, $label: "drawer open on the first render" },
      { layout: "drawer", defaultNavOpen: true, navLabel: "Main menu", $label: "drawer open from defaultNavOpen" },
      { layout: "mobile", $label: "mobile without mobile parts: the drawer" },
      { layout: "mobile", topNavigation, bottomNavigation, $label: "mobile: Top=Bar and the tab bar" },
      { layout: "mobile", topNavigation, canvas: "alt", $label: "mobile Bar on Canvas/Alt" },
      { layout: "mobile", topNavigation: { $: "TopNavigation", title: "Members", type: "compact" }, canvas: "flat", $label: "mobile: the TopNavigation keeps its own type" },
      { layout: "mobile", topNavigation, mobileTop: "band", hero: { $: "p", children: "Balance" }, bottomNavigation, $label: "mobile: Top=Band" },
      { layout: "mobile", topNavigation, mobileTop: "band", band: "accent", hero: { $: "p", children: "Balance" }, $label: "mobile: the Accent band" },
      { layout: "mobile", topNavigation, mobileTop: "band-sheet", band: "pale", hero: { $: "p", children: "Balance" }, $label: "mobile: Top=Band-Sheet" },
      { layout: "mobile", topNavigation, mobileTop: "media", backdrop: { $: "div", class: "photo", children: "Photo" }, actionBar: { $: "div", class: "bar", children: "Book" }, $label: "mobile: Top=Media with an action bar" },
      { layout: "mobile", hero: { $: "p", children: "Hero" }, floatingActions: { $: "button", type: "button", children: "New" }, $label: "mobile: a hero alone, floating actions" },
      { collapse: "sidebar", $label: "the toggle in the Sidebar's header" },
      { collapse: "none", sidebarCollapsed: true, $label: "no toggle, the rail" },
      { sidebarCollapsed: false, defaultSidebarCollapsed: true, $label: "controlled wins over the default" },
      { pattern: "list-detail", leadingPane: pane("Inbox"), $label: "list-detail: the rail and the list" },
      { pattern: "list-detail", leadingPane: pane("Inbox"), defaultSidebarCollapsed: false, $label: "list-detail expanded" },
      { pattern: "workspace", leadingPane: pane("Layers"), trailingPane: pane("Properties"), $label: "workspace panes" },
      { pattern: "docs", leadingPane: pane("Contents"), trailingPane: pane("On this page"), $label: "docs: the column" },
      { pattern: "focus", progress: { $: "p", children: "Step 2 of 3" }, trailingPane: pane("Summary"), $label: "focus: progress and the summary pane" },
      { pattern: "focus", progress: { $: "p", children: "Step 2 of 3" }, trailingPane: pane("Summary"), layout: "drawer", $label: "focus, narrow: the panes stack" },
      { pattern: "workspace", leadingPane: pane("Layers"), trailingPane: pane("Properties"), layout: "drawer", $label: "workspace, narrow: the panes stack" },
      { pattern: "top-bar", sidebar: undefined, $label: "top-bar without a Sidebar" },
      { pattern: "grid", $label: "grid: the Sidebar and the header follow" },
      { pattern: "grid", sidebar: { ...sidebar, theme: "default", density: "medium" }, header: { ...header, theme: "default", density: "medium" }, $label: "grid: their own theme and density win" },
      { sidePanel, $label: "a docked SidePanel" },
      { sidePanel, layout: "drawer", $label: "a SidePanel that cannot dock opens as the modal (nothing on the server)" },
      { sidePanel: { $: "aside", children: "Notes" }, layout: "drawer", $label: "other side content stacks under the page" },
      { floatingActions: { $: "button", type: "button", children: "New" }, banner: { $: "div", role: "status", children: "Trial ends in 3 days" }, $label: "floating actions and a banner" },
      { sidebar: { ...sidebar, collapsed: true }, $label: "the Sidebar's own collapsed starts the rail" },
      { sidebar: { ...sidebar, collapsed: true, onCollapsedChange: noop }, $label: "a Sidebar that owns its rail keeps its control" },
      { sidebar: { ...sidebar, variant: "workspace", workspaceItems: [{ id: "a", label: "Workspace A", icon: "icon-home-03-line" }] }, $label: "a workspace Sidebar cannot collapse" },
      { sidebar: { $: "nav", children: "Links" }, $label: "other navigation in the sidebar slot" },
      { header: { $: "AppShellHeader", main: { $: "PageHeader", title: "Members" } }, $label: "a header with the toggle and the Main row" },
      { class: "studio", style: { color: "red" }, "data-testid": "shell", id: "app", $label: "the root takes the rest" },
    ],
  },
  AppShellHeader: {
    slots: ["leading", "center", "actions", "main", "sections"],
    base: { leading: trail, actions: { $: "AppShellAction", icon: "icon-calendar-line", "aria-label": "Notifications" }, main: { $: "PageHeader", title: "Members" } },
    cases: [
      { center: { $: "div", role: "search", children: "Search" } },
      { sections: { $: "div", role: "tablist", children: "Tabs" } },
      { leading: undefined, actions: undefined, $label: "the Main row alone" },
      { leading: undefined, actions: undefined, main: undefined, sections: { $: "p", children: "Toolbar" }, $label: "sections alone" },
      { main: undefined, $label: "the top row alone" },
      { class: "page-header", "data-testid": "header", id: "top", $label: "the root takes the rest" },
    ],
  },
  AppShellAction: {
    base: { icon: "icon-calendar-line", "aria-label": "Notifications" },
    cases: [
      { count: 12 },
      { count: 120, tone: "accent", $label: "99+" },
      { count: 0, dot: true, $label: "no count: the dot" },
      { count: 2.6, $label: "a fractional count" },
      { dot: true, tone: "active" },
      { tooltip: "Alerts" },
      { tooltip: false },
      { icon: { $: "Icon", name: "icon-home-03-line" }, $label: "icon as a node" },
      { class: "bell", "data-testid": "bell", disabled: true, id: "bell", $label: "button props" },
    ],
  },
  AppShellAccount: {
    base: { name: "Ava Chen" },
    cases: [
      { src: "https://example.com/ava.jpg" },
      { theme: "blue" },
      { "aria-label": "Your account" },
      { type: "submit", class: "me", "data-testid": "me", id: "me", $label: "button props" },
    ],
  },
  AppShellPane: {
    slots: ["action"],
    base: { title: "Inbox", children: { $: "p", children: "Messages" } },
    cases: [
      { action: { $: "button", type: "button", children: "Filter" } },
      { headingLevel: 3 },
      { title: undefined, $label: "no header" },
      { title: undefined, action: { $: "button", type: "button", children: "Filter" }, $label: "an action alone" },
      { title: undefined, "aria-labelledby": "elsewhere", $label: "named from outside" },
      { title: { $: "em", children: "Inbox" }, $label: "title as a node" },
      { class: "list", "data-testid": "pane", id: "inbox", style: { width: "300px" }, $label: "the root takes the rest" },
    ],
  },
} satisfies ParitySpec;
