import type { ParitySpec } from "../../../parity";

const path = [{ id: "home", label: "Home" }, { id: "projects", label: "Projects" }, { id: "zen", label: "Zen DS" }, { id: "components", label: "Components" }, { id: "button", label: "Button" }, { id: "specs", label: "Specs" }];
const linked = [{ id: "home", label: "Home", href: "/" }, { id: "projects", label: "Projects", href: "/projects" }, { id: "zen", label: "Zen DS" }];

export default {
  Breadcrumbs: {
    base: { items: path.slice(0, 4) },
    cases: [
      { items: linked, $label: "links and buttons" },
      { items: path, maxItems: 3, $label: "collapsed behind the ellipsis" },
      { items: path, maxItems: 5, emphasis: "medium", master: false },
      { maxItems: 4, $label: "no more than maxItems: not collapsed" },
      { items: path, maxItems: 1, $label: "maxItems under 2: not collapsed" },
      {
        items: [
          { id: "home", label: "Home", icon: "icon-table-line" },
          { id: "a", label: "Alpha", level: "master", dash: false },
          { id: "b", label: "Beta", emphasis: "medium", state: "hover" },
          { id: "c", label: "Gamma", dash: true },
        ],
        $label: "each crumb's own level, emphasis, state and dash",
      },
      { items: [{ id: "only", label: "Only" }], $label: "one crumb: the current page, master" },
      { "aria-label": "You are here", class: "crumbs", "data-testid": "crumbs", id: "dropped", style: { opacity: 0.5 }, $label: "aria-label, class and data-* reach the root" },
      {
        items: undefined,
        children: [
          { $: "BreadcrumbItem", item: { id: "home", label: "Home", href: "/" } },
          { $: "BreadcrumbItem", item: { id: "docs", label: "Docs" }, emphasis: "medium" },
          { $: "BreadcrumbItem", item: { id: "guide", label: "Guide", emphasis: "medium" }, level: "master", state: "hover" },
          { $: "BreadcrumbItem", item: { id: "page", label: "Page" } },
        ],
        maxItems: 3,
        $label: "BreadcrumbItem children, collapsed",
      },
    ],
  },
  BreadcrumbItem: {
    base: { item: { id: "projects", label: "Projects" } },
    cases: [
      { item: { id: "projects", label: "Projects", href: "/projects" }, $label: "a link" },
      { item: { id: "projects", label: "Projects", href: "/projects" }, current: true, $label: "current wins over href" },
      { item: { id: "home", label: "Home", icon: "icon-table-line" }, level: "master" },
      { item: { id: "home", label: "Home", level: "master", emphasis: "medium", state: "hover" }, $label: "the item's own fields" },
      { item: { id: "home", label: "Home", level: "master", emphasis: "medium" }, level: "sub", emphasis: "default", $label: "props win over the item's fields" },
      { "data-testid": "crumb", class: "dropped", id: "dropped", $label: "only data-* reach the root" },
    ],
  },
} satisfies ParitySpec;
