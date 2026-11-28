import type { ParitySpec } from "../../../parity";

/* The Search playground (PlatformExamples "Search"): "Search components", Default variant, Medium. */
const noop = () => {};
const statuses = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "done", label: "Done" },
];

export default {
  Search: {
    base: { placeholder: "Search components" },
    cases: [
      { value: "button", $label: "a value: the clear button" },
      { defaultValue: "chip", $label: "uncontrolled value" },
      { value: "button", clearable: false, $label: "not clearable" },
      { value: "button", disabled: true, $label: "disabled hides the clear button" },
      { state: "inputted", $label: "state inputted shows the clear button" },
      { label: "Find a component" },
      { label: { $: "strong", children: "Find" }, $label: "node label" },
      { "aria-label": "Search the docs" },
      { placeholder: undefined, $label: "the locale's placeholder" },
      { shortcut: "k" },
      { shortcut: "k", value: "chip", $label: "shortcut hides under a value" },
      { shortcut: "k", disabled: true },
      { shortcut: "k", "aria-keyshortcuts": "Alt+K", $label: "shortcut wins over aria-keyshortcuts" },
      { "aria-keyshortcuts": "Alt+K" },
      { theme: "filter-icon", onFilterClick: noop },
      { theme: "filter-icon", filterHasPopup: "dialog", filterExpanded: false, filterActionLabel: "Filters" },
      { theme: "filter-dropdown", filterLabel: "Status" },
      { theme: "filter-dropdown", filterLabel: { $: "strong", children: "Status" }, $label: "node filter label" },
      { theme: "filter-dropdown", filterOptions: statuses, filterValue: "open", filterActionLabel: "Status" },
      { theme: "filter-dropdown", filterOptions: statuses, filterInteractive: false },
      { theme: "filter-dropdown", value: "chip", $label: "clear button beside the filter" },
      { theme: "filter-icon", disabled: true, $label: "disabled locks the filter" },
      { leading: { $: "Icon", name: "icon-list-line", decorative: true }, $label: "node leading" },
      { trailing: { $: "span", children: "⌘K" }, $label: "node trailing replaces the group" },
      { iconSearch: false, leading: "icon-plus-line", $label: "leading wins over iconSearch" },
      { variant: "popover", size: "md", shape: "rounded", $label: "popover ignores size and shape" },
      { size: "sm", shape: "rounded", value: "x" },
      { variant: "popover", value: "x" },
      { id: "find", name: "q", class: "find", style: { width: "240px" }, "data-testid": "find", $label: "class joins zen-search on the root, the rest on the input" },
    ],
  },
} satisfies ParitySpec;
