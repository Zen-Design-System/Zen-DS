/**
 * Wave 3, group 8: Sidebar and AppShell (tests/vue-behaviour/harness.ts). The server renders their first state; what
 * happens next is compared here: the Sidebar's own collapse control and the AppShell's header toggle moving the rail,
 * the flyout (SidebarSubMenu) opened and closed from the keyboard with focus back on its rail row, the navigation drawer
 * of a narrow shell (its trail on a phone gives way to Back) closed with Escape, the account Menu, and TopNavigation's
 * `titleMenu` (the W2 prop that waited for Menu).
 *
 * Icons are from the core set, so no lazy icon bucket loads while the steps run. Handlers record ids, not the row
 * objects (a row given as a slot holds vnodes).
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Record, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const sections = [
  { items: [
    { id: "home", label: "Home", icon: "icon-home-03-line" as const },
    { id: "inbox", label: "Inbox", icon: "icon-message-chat-circle-line" as const, counter: 3 },
  ] },
  { label: "Projects", items: [
    { id: "web", label: "Website", icon: "icon-link-01-line" as const, children: [{ id: "web-pages", label: "Pages" }, { id: "web-assets", label: "Assets" }] },
  ] },
];

const railRows = [{ items: [
  { id: "home", label: "Home", icon: "icon-home-03-line" as const },
  { id: "projects", label: "Projects", icon: "icon-table-line" as const },
] }];
const flyoutItems = [
  { id: "components", label: "Components", icon: "icon-table-line" as const },
  { id: "tokens", label: "Tokens", icon: "icon-list-line" as const, counter: 8 },
];

const shellSections = [
  { items: [{ id: "home", label: "Home", icon: "icon-home-03-line" as const }, { id: "members", label: "Members", icon: "icon-user-circle-line" as const }] },
  { label: "Settings", items: [{ id: "billing", label: "Billing", icon: "icon-building-02-line" as const }] },
];
const crumbs = [{ id: "home", label: "Home" }, { id: "members", label: "Members" }];

const accountItems = [
  { id: "profile", label: "Profile", icon: "icon-user-circle-line" as const },
  { id: "settings", label: "Settings", icon: "icon-settings-03-line" as const },
  { type: "separator" as const },
  { id: "sign-out", label: "Sign out" },
];

/** The title menu's entries run their own onSelect (TopNavigation passes the Menu no handler of its own). */
const mailboxes = (record: Record) => [
  { id: "inbox", label: "Inbox", icon: "icon-message-chat-circle-line" as const, onSelect: () => record("select", "inbox") },
  { id: "archive", label: "Archive", icon: "icon-file-doc-line" as const, onSelect: () => record("select", "archive") },
];

export const scenarios: Scenario[] = [
  {
    name: "Sidebar: its header control collapses it to the rail and Enter expands it again; a group row closes its children",
    react: (record) => reactState(false, (collapsed, set) => (
      <R.Sidebar sections={sections} selectedId="web-pages" collapsed={collapsed}
        onCollapsedChange={(next) => { record("collapsedChange", next); set(next); }} onItemClick={(item) => record("itemClick", item.id)} />
    )),
    vue: (record) => vueState(false, (collapsed, set) => h(V.Sidebar, {
      sections, selectedId: "web-pages", collapsed,
      onCollapsedChange: (next: boolean) => { record("collapsedChange", next); set(next); },
      onItemClick: (item: { id: string }) => record("itemClick", item.id),
    })),
    // Rows: Home, Inbox, Website (open: it holds the selected Pages), Pages, Assets.
    steps: [{ click: ".zen-sidebar__collapse" }, { press: "{Enter}" }, { click: "button.zen-sidebar__item", nth: 2 }],
  },
  {
    name: "AppShell: the header's toggle collapses the Sidebar beside the page to its rail, Enter expands it",
    react: (record) => (
      <R.AppShell layout="desktop" mainId="page" onSidebarCollapsedChange={(collapsed) => record("sidebarCollapsedChange", collapsed)}
        sidebar={<R.Sidebar sections={shellSections} selectedId="home" />}
        header={<R.AppShellHeader main={<R.PageHeader title="Home" />} />}>
        <p>Home page</p>
      </R.AppShell>
    ),
    vue: (record) => h(V.AppShell, { layout: "desktop", mainId: "page", onSidebarCollapsedChange: (collapsed: boolean) => record("sidebarCollapsedChange", collapsed) }, {
      sidebar: () => h(V.Sidebar, { sections: shellSections, selectedId: "home" }),
      header: () => h(V.AppShellHeader, null, { main: () => h(V.PageHeader, { title: "Home" }) }),
      default: () => h("p", "Home page"),
    }),
    steps: [{ click: "[aria-label='Collapse sidebar']" }, { press: "{Enter}" }],
  },
  {
    name: "Sidebar flyout: Enter on a row opens a SidebarSubMenu, Tab enters it, Escape closes it with focus back on the row; Enter on a sub row picks it",
    react: (record) => reactState(false, (open, set) => (
      <R.Sidebar sections={railRows}
        onItemClick={(item) => { record("itemClick", item.id); if (item.id === "projects") set(true); }}
        subMenu={open ? <R.SidebarSubMenu items={flyoutItems} onItemClick={(item) => { record("subItemClick", item.id); set(false); }} /> : undefined}
        subMenuLabel="Projects" onSubMenuClose={(event) => { record("subMenuClose", event); set(false); }} />
    )),
    vue: (record) => vueState(false, (open, set) => h(V.Sidebar, {
      sections: railRows, subMenuLabel: "Projects",
      onItemClick: (item: { id: string }) => { record("itemClick", item.id); if (item.id === "projects") set(true); },
      onSubMenuClose: (event: Event) => { record("subMenuClose", event); set(false); },
    }, open ? { subMenu: () => h(V.SidebarSubMenu, { items: flyoutItems, onItemClick: (item: { id: string }) => { record("subItemClick", item.id); set(false); } }) } : {})),
    // No brand and no collapse control: the first Tab lands on Home, the second on Projects.
    steps: [{ press: "{Tab}" }, { press: "{Tab}" }, { press: "{Enter}" }, { press: "{Tab}" }, { press: "{Escape}" }, { press: "{Enter}" }, { press: "{Tab}" }, { press: "{Enter}" }],
  },
  {
    name: "AppShell on a phone: the trail gives way to Back, the menu button opens the Sidebar in the drawer on the current page, Escape closes it with focus back",
    react: (record) => (
      <div style={{ width: 390 }}>
        <R.AppShell mainId="page" onNavOpenChange={(open) => record("navOpenChange", open)}
          sidebar={<R.Sidebar sections={shellSections} selectedId="members" />}
          header={<R.AppShellHeader leading={<R.Breadcrumbs items={crumbs} onNavigate={(item) => record("navigate", item.id)} />} main={<R.PageHeader title="Members" />} />}>
          <p>Members page</p>
        </R.AppShell>
      </div>
    ),
    vue: (record) => h("div", { style: { width: "390px" } }, [
      h(V.AppShell, { mainId: "page", onNavOpenChange: (open: boolean) => record("navOpenChange", open) }, {
        sidebar: () => h(V.Sidebar, { sections: shellSections, selectedId: "members" }),
        header: () => h(V.AppShellHeader, null, {
          leading: () => h(V.Breadcrumbs, { items: crumbs, onNavigate: (item: { id: string }) => record("navigate", item.id) }),
          main: () => h(V.PageHeader, { title: "Members" }),
        }),
        default: () => h("p", "Members page"),
      }),
    ]),
    // The drawer opens with focus on Members (aria-current); Tab moves to Billing; Escape closes it.
    steps: [{ click: "[aria-label='Open navigation']" }, { press: "{Tab}" }, { press: "{Escape}" }],
  },
  {
    name: "AppShellAccount: a click opens its Menu, ↓ moves, Escape closes it with focus back on the account",
    react: (record) => (
      <R.Menu align="end" trigger={<R.AppShellAccount name="Ava Chen" />} items={accountItems}
        onSelect={(item) => record("select", item.id)} onOpenChange={(open) => record("openChange", open)} />
    ),
    vue: (record) => h(V.Menu, {
      align: "end", items: accountItems,
      onSelect: (item: { id: string }) => record("select", item.id),
      onOpenChange: (open: boolean) => record("openChange", open),
    }, { trigger: () => h(V.AppShellAccount, { name: "Ava Chen" }) }),
    steps: [{ click: ".zen-app-shell-account" }, { press: "{ArrowDown}" }, { press: "{Escape}" }],
  },
  {
    name: "TopNavigation titleMenu: the title button opens its Menu, ↓ and Enter choose a mailbox and focus goes back to the title",
    react: (record) => (
      <R.TopNavigation title="Inbox" titleMenu={mailboxes(record)} />
    ),
    vue: (record) => h(V.TopNavigation, { title: "Inbox", titleMenu: mailboxes(record) }),
    steps: [{ click: ".zen-top-nav__title-button" }, { press: "{ArrowDown}" }, { press: "{Enter}" }],
  },
];

describeBehaviour("app-shell", scenarios);
