import type { ParitySpec } from "../../../parity";

// The playground's Popover (PlatformExamples, PlatformPopoverContent): "Sort by", the icon content set, "Last updated"
// selected. An open Popover renders on the server in both libraries (it is not portalled; usePresence starts mounted).
const photo = "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%2F%3E";
const sortItems = [
  { id: "updated", label: "Last updated", leading: "icon-clock-line", selected: true },
  { id: "name", label: "Name", leading: "icon-table-line" },
  { id: "size", label: "File size", leading: "icon-image-line" },
  { id: "status", label: "Status", leading: "icon-list-line", disabled: true },
];
const richItems = [
  { id: "a", label: "Ava Chen", caption: "Product Designer", photoSrc: photo, photoAlt: "Ava" },
  { id: "b", label: "Bao Nguyen", caption: "Engineer", theme: "avatar-big", photoSrc: photo },
  { id: "c", label: "Q4 brief.doc", caption: "Edited 2h ago", theme: "photo-small", photoSrc: photo },
  { id: "d", label: "Arc desk lamp", theme: "photo-big", photoSrc: photo, photoAlt: "Lamp", selected: true },
  { id: "e", label: "Figma", theme: "dock-icon", leading: "icon-table-line", trailing: "icon-list-line" },
  { id: "f", label: "Active", theme: "badge", badgeTheme: "green" },
  { id: "g", label: "Archived", theme: "badge" },
  { id: "h", label: "Create", function: "manual-add-new", trailing: "icon-plus-line" },
  { id: "i", label: 42, value: "forty-two" },
];
const multiItems = [
  { id: "todo", label: "To do", selected: true },
  { id: "doing", label: "In progress" },
  { id: "done", label: "Done", disabled: true, selected: true },
];

export default {
  Popover: {
    base: { open: true, label: "Sort by", items: sortItems },
    cases: [
      { open: false, $label: "closed: nothing" },
      { search: true, searchValue: "na", $label: "search: the query filters the items" },
      { search: true, searchValue: "zzz", searchPlaceholder: "Find a sort", searchClearable: false, $label: "search: no match, own placeholder, no clear button" },
      { search: true, searchValue: "na", onSearchChange: () => undefined, $label: "controlled search: the parent filters" },
      { search: true, items: undefined, children: { $: "PopoverItem", label: "Custom" }, $label: "search over children" },
      { label: undefined, "aria-label": "Sort by", $label: "named by aria-label" },
      { "aria-labelledby": "sort-heading", $label: "aria-labelledby wins over the label" },
      { "aria-label": "Order", $label: "aria-label beside a label" },
      { label: { $: "strong", children: "Sort" }, $label: "node label" },
      { label: "", "aria-label": "Sort by", $label: "empty label" },
      { items: [], $label: "empty: the locale's No results" },
      { items: [], emptyState: "Nothing matches", $label: "custom empty state" },
      { items: [], emptyState: { $: "em", children: "None yet" }, $label: "node empty state" },
      { items: [], emptyState: null, $label: "null empty state: nothing" },
      { items: undefined, children: [{ $: "PopoverItem", label: "Rename" }, { $: "PopoverItem", label: "Delete", selected: true }], $label: "PopoverItem children" },
      { items: [], children: { $: "PopoverItem", label: "Custom row" }, $label: "children beside no items: no empty state" },
      { items: undefined, $label: "no items, no children" },
      { items: richItems, $label: "every item theme" },
      { items: multiItems, multiple: true, $label: "multiple: checkbox rows" },
      { width: "fill", $label: "width fill" },
      { width: "hug", maxWidth: 360, $label: "width hug, max width" },
      { width: 320, $label: "fixed width" },
      { width: 320, maxWidth: 400, $label: "fixed width, max width" },
      { maxWidth: 320, $label: "max width without a width: no variable" },
      { width: Number.NaN, $label: "a width that is not a number" },
      { scrollBar: false, autoFocus: true, align: "end", placement: "cover", $label: "options that act after mount" },
      { id: "sort", class: "wide", style: { marginTop: "4px" }, "data-testid": "pop", title: "Sort", role: "dialog", $label: "attributes reach the root, the id names the label" },
    ],
  },
  PopoverItem: {
    base: { label: "Last updated" },
    // `item` is an object whose type text names IconName (its leading/trailing fields): the matrix would pass an icon name
    // as the whole item. The cases below cover it.
    skip: ["item"],
    cases: [
      { caption: "Newest first" },
      { leading: "icon-clock-line", caption: "Newest first", selected: true },
      { leading: { $: "Icon", name: "icon-table-line", decorative: true }, $label: "node leading" },
      { trailing: { $: "Badge", children: "New" }, $label: "node trailing" },
      { trailing: "icon-list-line", caption: { $: "em", children: "Node caption" }, $label: "trailing icon, node caption" },
      { label: { $: "strong", children: "Bold" }, $label: "node label" },
      { label: undefined, leading: "icon-table-line", $label: "no label: no content box" },
      { label: "", caption: "Only a caption", $label: "empty label, a caption" },
      { selected: true, control: "checkbox" },
      { selected: true, disabled: true, control: "checkbox" },
      { itemRole: "menuitemcheckbox", selected: true },
      { itemRole: "menuitemradio" },
      { itemRole: "menuitem", selected: true },
      { theme: "badge", $label: "badge theme without an item" },
      { theme: "badge", function: "manual-add-new", $label: "badge theme, manual-add-new: a label row" },
      { theme: "photo-small", leading: "icon-table-line", $label: "photo theme without a photo" },
      { theme: "dock-icon", leading: "icon-table-line" },
      { function: "manual-add-new", label: "Create", trailing: { $: "Badge", size: "medium", theme: "accent", background: "solid", leadingIcon: false, children: "Design" }, $label: "the create row" },
      { item: { id: "active", label: "Active", theme: "badge", badgeTheme: "green" }, $label: "item: badge" },
      { item: { id: "ava", label: "Ava Chen", caption: "Designer", photoSrc: photo, photoAlt: "Ava" }, $label: "item: photo, avatar by default" },
      { item: { id: "bao", label: "Bao", theme: "avatar-big", photoSrc: photo }, $label: "item: avatar big" },
      { item: { id: "doc", label: "Brief", theme: "photo-small", photoSrc: photo, photoAlt: "Brief" }, $label: "item: photo small" },
      { item: { id: "lamp", label: "Lamp", theme: "photo-big", photoSrc: photo }, $label: "item: photo big" },
      { item: { id: "x", label: "From the item", caption: "c", leading: "icon-table-line", trailing: "icon-list-line", selected: true, disabled: true }, label: "Ignored", caption: "Ignored", $label: "item wins over props" },
      { item: { id: "y", label: "Item", selected: false }, selected: true, $label: "item's selected false wins" },
      { id: "row", class: "row", style: { marginTop: "4px" }, "data-testid": "row", "aria-label": "Row", title: "Row", type: "submit", role: "link", $label: "attributes reach the button, own type and role win" },
    ],
  },
  PopoverSearch: {
    base: { open: true, label: "Assignee", items: sortItems },
    inherits: ["Popover"],
    cases: [
      { searchValue: "na", searchPlaceholder: "Find a field", $label: "a query filters, own placeholder" },
      { searchClearable: false, searchValue: "x", $label: "no clear button, no match" },
    ],
  },
  PopoverBunkAction: {
    base: {
      "aria-label": "Selection actions",
      children: [
        { $: "PopoverBunkActionGroup", "aria-label": "History", children: [{ $: "IconButton", icon: "icon-table-line", "aria-label": "Undo", tooltip: false }, { $: "IconButton", icon: "icon-list-line", "aria-label": "Redo", tooltip: false }] },
        { $: "PopoverBunkActionDivider" },
        { $: "PopoverBunkActionGroup", "aria-label": "Delete", children: { $: "button", type: "button", children: "Delete" } },
      ],
    },
    cases: [
      { class: "bar", id: "bar", style: { marginTop: "4px" }, "data-testid": "bar", role: "group", "data-tone": "mine", $label: "attributes reach the root, the caller's role wins, own tone wins" },
      { children: undefined, $label: "empty" },
    ],
  },
  PopoverBunkActionGroup: {
    base: { "aria-label": "Format", children: { $: "button", type: "button", children: "Bold" } },
    cases: [{ class: "group", role: "toolbar", id: "fmt", "data-testid": "fmt", $label: "attributes and role" }],
  },
  PopoverBunkActionDivider: {
    cases: [{ class: "line", role: "presentation", "aria-orientation": "horizontal", "data-testid": "line", $label: "attributes win" }],
  },
  PopoverManualAddNew: {
    base: { open: true, items: [{ id: "design", label: "Design" }, { id: "research", label: "Research" }] },
    inherits: ["Popover"],
    cases: [
      { searchValue: "des", $label: "a query that matches" },
      { searchValue: "Ops", $label: "a new value: the create row" },
      { searchValue: "Ops", createLabel: "Add", label: "Tags", $label: "own create label and label" },
      { searchValue: "design", $label: "an existing value: no create row" },
      { searchValue: "Ops", multiple: true, $label: "multiple" },
      { items: undefined, $label: "no items" },
    ],
  },
} satisfies ParitySpec;
