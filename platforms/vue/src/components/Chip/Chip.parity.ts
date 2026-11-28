import type { ParitySpec } from "../../../parity";

const noop = () => {};
const photo = "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%2F%3E";
// The playground's Advanced chip: a Status filter over three options.
const status = [
  { id: "active", label: "Active" },
  { id: "paused", label: "Paused" },
  { id: "archived", label: "Archived" },
];
const picked = (...ids: string[]) => status.map((item) => ({ ...item, selected: ids.includes(item.id) }));
const people = [
  { id: "ava", label: "Ava Chen", photoSrc: photo, photoAlt: "Ava", selected: true },
  { id: "bao", label: "Bao Nguyen", photoSrc: photo },
  { id: "list", label: "List view", leading: "icon-list-line" },
];

/*
 * An open Chip renders its Popover in place on the server in both libraries (usePresence starts mounted). The phone's
 * Bottom Sheet and `popoverPortal`'s layer wait for the mount (nothing on the server); they are compared in the browser
 * (tests/vue-behaviour/scenarios/chip.tsx).
 */
export default {
  Chip: {
    base: { variant: "advanced", size: "small", dropdown: true, popoverLabel: "Status", popoverItems: status, children: "Status" },
    cases: [
      // Advanced: the app keeps the choice (the playground) or the chip does.
      { selectionMode: "single", selectionCount: 0, selected: false, onPopoverSelect: noop, onPopoverOpenChange: noop, $label: "playground: controlled, nothing picked" },
      { selected: true, selectionMode: "single", selectionCount: 1, popoverItems: picked("paused"), onPopoverSelect: noop, onClearSelection: noop, children: "Paused", $label: "controlled, one picked: the close affordance clears" },
      { selected: true, selectionMode: "multiple", selectionCount: 3, popoverItems: picked("active", "paused", "archived"), onPopoverSelect: noop, onClearSelection: noop, $label: "multiple: the count and its remove" },
      { selected: true, selectionMode: "multiple", selectionCount: 1, onClearSelection: noop, $label: "multiple with one: the plain close" },
      { selected: true, selectionMode: "multiple", selectionCount: 2, $label: "multiple without a clear handler" },
      { selected: true, selectionMode: "multiple", selectionCount: 2.7, $label: "a fractional count is truncated" },
      { popoverItems: picked("paused"), children: "Paused", $label: "keeps its choice, started on a value" },
      { popoverItems: picked("paused"), children: "Paused", popoverLabel: undefined, $label: "started on a value, no popover label" },
      { defaultSelected: true, popoverItems: picked("paused"), children: "Paused", $label: "uncontrolled, Selected from the start" },
      { defaultSelected: false, onPopoverSelect: noop, onClearSelection: noop, $label: "uncontrolled while listening" },
      { popoverItems: people, children: "Ava Chen", photoSrc: photo, theme: "leading-photo", $label: "started on a photo value" },
      { popoverOpen: true, $label: "open: the Popover in place" },
      { defaultPopoverOpen: true, popoverMultiple: true, popoverItems: picked("active", "archived"), $label: "open uncontrolled, multiple" },
      { popoverOpen: true, popoverSearch: true, popoverSearchValue: "pa", popoverSearchPlaceholder: "Find a status", $label: "open with its search" },
      { popoverOpen: true, popoverSearch: true, popoverSearchValue: "a", onPopoverSearchChange: noop, popoverScrollBar: false, $label: "open, the app filters" },
      { popoverOpen: true, popoverLabel: { $: "strong", children: "Status" }, $label: "open, a node label" },
      { popoverOpen: true, onPopoverCreate: noop, popoverLabel: undefined, $label: "open: Manual-Add-New" },
      { popoverOpen: true, onPopoverCreate: noop, popoverCreateLabel: "Add", popoverSearchValue: "Ops", popoverMultiple: true, $label: "Manual-Add-New with a typed value" },
      { onPopoverCreate: noop, popoverItems: undefined, $label: "closed Manual-Add-New without items" },
      { popoverOpen: true, popoverPortal: true, $label: "open in the overlay layer: nothing on the server" },
      { popoverOpen: true, disabled: true, $label: "a disabled chip opens nothing" },
      { popoverOpen: true, state: "disabled", $label: "State=Disabled opens nothing" },
      { counter: 2, children: "Filters", popoverItems: undefined, $label: "Advanced counter" },
      { counter: "", popoverItems: undefined, $label: "an empty counter is not named" },
      { counter: 2, children: { $: "strong", children: "Filters" }, popoverItems: undefined, $label: "counter beside a node label" },
      { counter: 2, "aria-label": "Two filters", popoverItems: undefined, $label: "own name wins over the count" },
      { selected: true, selectionMode: "multiple", selectionCount: 4, "aria-labelledby": "filter-heading", $label: "aria-labelledby wins" },
      { trailing: "icon-list-line", $label: "trailing icon name" },
      { trailing: { $: "span", children: "⌘K" }, selected: true, $label: "trailing node replaces the close" },
      { leading: "icon-list-line", theme: "leading-icon", $label: "leading icon name" },
      { leading: { $: "Icon", name: "icon-list-line" }, $label: "leading node without a theme" },
      { photoSrc: photo, photoAlt: "Ava", size: "xsmall", $label: "photo at XSmall" },
      { photoSrc: photo, size: "md", $label: "photo at Medium" },
      { level: "primary", $label: "Advanced has no Primary" },
      { state: "press", popoverItems: undefined, $label: "pressed: the chevron points up" },
      { state: "placeholder", $label: "placeholder label style" },
      { dropdown: false, $label: "no chevron" },
      { class: "filter", "data-testid": "chip", id: "status-chip", style: { opacity: 0.5 }, $label: "attributes go to the button" },
      // Normal: a toggle pill.
      { variant: "normal", popoverItems: undefined, dropdown: undefined, popoverLabel: undefined, children: "Chip", $label: "normal" },
      { variant: "normal", popoverItems: undefined, dropdown: undefined, selected: true, "aria-pressed": true, onClick: noop, children: "Chip", $label: "normal, playground selected" },
      { variant: "normal", popoverItems: undefined, dropdown: undefined, defaultSelected: true, children: "Chip", $label: "normal, uncontrolled on" },
      { variant: "normal", popoverItems: undefined, dropdown: undefined, level: "primary", counter: 4, children: "Unread", $label: "normal counter" },
      { variant: "normal", popoverItems: undefined, dropdown: true, children: "More", $label: "normal with a chevron" },
      { variant: "normal", popoverItems: undefined, dropdown: undefined, role: "radio", "aria-checked": true, selected: true, tabIndex: 0, children: "Week", $label: "normal as a radio (ChipGroup)" },
      { variant: "normal", popoverItems: undefined, dropdown: undefined, level: "overlay", selected: true, children: "On a photo", $label: "overlay alias" },
      { variant: "normal", popoverItems: undefined, dropdown: undefined, "aria-haspopup": "dialog", "aria-expanded": false, children: "Filters", $label: "normal opening an outside sheet" },
      // Number-only: a count, or a pressable number.
      { variant: "number-only", popoverItems: undefined, value: 3, children: undefined, $label: "number-only count: a span" },
      { variant: "number-only", popoverItems: undefined, children: "12", $label: "number-only count from its children" },
      { variant: "number-only", popoverItems: undefined, value: 7, onClick: noop, $label: "number-only with a click: a button" },
      { variant: "number-only", popoverItems: undefined, counter: 5, selected: false, $label: "number-only, counter as value, toggle off" },
      { variant: "number-only", popoverItems: undefined, value: 2, selected: true, "aria-pressed": true, level: "secondary", $label: "number-only selected (NpsScale)" },
      { variant: "number-only", popoverItems: undefined, value: 1, disabled: true, $label: "number-only disabled" },
      { variant: "number-only", popoverItems: undefined, value: 9, type: "submit", name: "score", $label: "number-only submit" },
      { variant: "number-only", popoverItems: undefined, value: 4, name: "score", class: "rank", "data-testid": "rank", $label: "a static count drops button attributes" },
    ],
  },
} satisfies ParitySpec;
