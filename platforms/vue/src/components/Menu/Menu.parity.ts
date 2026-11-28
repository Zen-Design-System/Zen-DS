import type { ParitySpec } from "../../../parity";

// The playground's Menu (menu examples): a trigger and its actions. The open menu is portalled, so the server renders the
// trigger only in both libraries; the open state is proved by tests/vue-behaviour/scenarios/popover-menu.tsx.
const items = [
  { id: "duplicate", label: "Duplicate", icon: "icon-table-line", shortcut: "⌘D" },
  { id: "rename", label: "Rename", icon: "icon-list-line", caption: "Change the file name" },
  { type: "separator" },
  { type: "group", label: "Share", items: [{ id: "link", label: "Copy link", icon: "icon-image-line" }] },
  { id: "delete", label: "Delete", icon: "icon-home-03-line", danger: true },
];

export default {
  Menu: {
    base: { trigger: { $: "Button", children: "Actions" }, items },
    slots: ["trigger"],
    // An open menu's trigger names the portalled menu (aria-controls) by a generated id that the server never renders, so
    // the canonical HTML cannot pair it; the behaviour scenario compares the open state instead.
    skip: ["open", "defaultOpen"],
    cases: [
      { open: false, $label: "controlled closed" },
      { defaultOpen: false, $label: "uncontrolled closed" },
      { trigger: { $: "IconButton", icon: "icon-plus-line", "aria-label": "Actions for Invoice 1024", tooltip: false }, $label: "an icon trigger" },
      { trigger: { $: "Button", id: "own-trigger", children: "Actions" }, $label: "the trigger's own id" },
      { trigger: { $: "button", type: "button", class: "plain", children: "More" }, $label: "a plain button" },
      { "aria-label": "Invoice actions", class: "wide", "data-testid": "menu", align: "end", $label: "surface props, closed" },
      { items: undefined, children: [{ $: "MenuItem", label: "Rename" }, { $: "MenuSeparator" }, { $: "MenuItem", label: "Delete", danger: true }], $label: "composed children" },
    ],
  },
  MenuItem: {
    base: { label: "Duplicate" },
    cases: [
      { icon: "icon-table-line", shortcut: "⌘D", $label: "icon and shortcut" },
      { icon: { $: "Icon", name: "icon-list-line", size: "base", decorative: true }, $label: "node icon" },
      { caption: "Anyone with the link can view" },
      { caption: { $: "em", children: "Node caption" }, $label: "node caption" },
      { danger: true, icon: "icon-home-03-line", disabled: true },
      { id: "dup", class: "row", "data-testid": "dup", title: "dropped", $label: "only class and data-* reach the row" },
    ],
  },
  MenuSeparator: {
    cases: [{ class: "line", "data-testid": "line", id: "dropped", $label: "only class and data-* reach the line" }],
  },
  MenuGroup: {
    base: { label: "Share", children: [{ $: "MenuItem", label: "Copy link" }, { $: "MenuSeparator" }, { $: "MenuItem", label: "Email" }] },
    cases: [{ class: "group", "data-testid": "share", title: "dropped", $label: "only class and data-* reach the group" }],
  },
} satisfies ParitySpec;
