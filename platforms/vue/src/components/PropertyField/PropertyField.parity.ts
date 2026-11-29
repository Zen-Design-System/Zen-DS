import type { ParitySpec } from "../../../parity";

/*
 * PropertyField has no playground: the base follows the input page's "Task properties" example (a row with its icon,
 * label and a value cell). The cells' bases stand alone (named by `aria-label`), as outside a row. Pickers render nothing
 * on the server (Popover and DatePicker wait for mount), and a PropertyPeople or PropertyTags inside a row puts its + after
 * the label only after mount (React: a layout effect), so these cases prove the closed rows and cells;
 * tests/vue-behaviour/scenarios/property-field.tsx plays the pickers, the + and text editing. Option labels are text;
 * icons are from the core set (a lazy icon renders a Suspense fallback on the React server).
 */
const noop = () => {};
const photo = "https://example.com/ava.jpg";

const priority = [
  { value: "urgent", label: "Urgent", icon: "icon-flag-01-line", tone: "negative" },
  { value: "normal", label: "Normal", icon: "icon-flag-01-line", tone: "warning" },
  { value: "low", label: "Low", icon: "icon-flag-01-line" },
  { value: "later", label: "Later", disabled: true },
];
const plain = [{ value: "web", label: "Web" }, { value: "ios", label: "iOS" }];
const people = [
  { value: "alex", label: "Alex Duong", photoSrc: photo },
  { value: "sun", label: "Sun Hung" },
  { value: "linh", label: "Linh Tran", photoSrc: photo, disabled: true },
];
const tags = [
  { value: "ds", label: "Design System", theme: "blue" },
  { value: "ui", label: "UI Design", theme: "orange" },
  { value: "research", label: "Research" },
];

export default {
  PropertyField: {
    base: { label: "Sprint", icon: "icon-list-line", children: { $: "PropertyText", defaultValue: "Sprint 42" } },
    cases: [
      { icon: undefined, $label: "no icon" },
      { icon: { $: "Icon", name: "icon-clock-line" }, $label: "an icon node" },
      { label: { $: "strong", children: "Sprint" }, $label: "a node label" },
      { action: { label: "Add a subtask", onClick: noop }, $label: "action: the + after the label" },
      { action: { label: "Add a subtask" }, $label: "action without a handler" },
      { children: { $: "PropertyText" }, $label: "an empty text value" },
      { children: { $: "PropertyText", readOnly: true, defaultValue: "Sprint 42" }, $label: "a read-only text value" },
      { label: "Priority", children: { $: "PropertySelect", options: priority, defaultValue: "urgent" } },
      { label: "Priority", children: { $: "PropertySelect", options: priority, readOnly: true, value: "normal" }, $label: "read-only select" },
      { label: "Status", children: { $: "PropertyStatus", defaultValue: "in-progress", progress: 60 } },
      { label: "Status", children: { $: "PropertyStatus", readOnly: true, value: "done" }, $label: "read-only status" },
      { label: "Due", children: { $: "PropertyDate", defaultValue: "2026-06-07" } },
      { label: "Due", children: { $: "PropertyDate", readOnly: true, value: null }, $label: "read-only empty date" },
      { label: "Assignee", children: { $: "PropertyPeople", options: people, defaultValue: ["alex", "sun"] }, $label: "people in a row: the + comes after mount" },
      { label: "Assignee", children: { $: "PropertyPeople", options: people, readOnly: true, value: ["sun"] }, $label: "read-only people" },
      { label: "Labels", children: { $: "PropertyTags", options: tags, defaultValue: ["ds"], onCreate: noop } },
      { label: "Labels", action: { label: "Manage labels" }, children: { $: "PropertyTags", options: tags, defaultValue: [] }, $label: "action wins over the cell's +" },
      { class: "row", id: "sprint-row", title: "Sprint", "data-testid": "row", "aria-labelledby": "ignored", style: { gridColumn: "span 2" }, $label: "attributes go to the root; its own naming wins" },
    ],
  },
  PropertyText: {
    base: { "aria-label": "Sprint", defaultValue: "Sprint 42" },
    cases: [
      { defaultValue: "", $label: "empty: the locale's placeholder" },
      { defaultValue: "", placeholder: "Add a sprint" },
      { defaultValue: "", placeholder: { $: "em", children: "None yet" }, $label: "a node placeholder" },
      { value: "Sprint 43", $label: "controlled" },
      { value: "", $label: "controlled empty" },
      { state: "editing", readOnly: true, $label: "fixed editing state stays an input" },
      { state: "editing", defaultValue: "", $label: "fixed editing state, empty" },
      { "aria-label": undefined, $label: "no name" },
      { class: "cell", "data-testid": "sprint", title: "dropped", $label: "only data-* and class reach the cell" },
      { readOnly: true, defaultValue: "", class: "cell", "data-testid": "sprint" },
    ],
  },
  PropertySelect: {
    base: { "aria-label": "Priority", options: priority, defaultValue: "urgent" },
    cases: [
      { defaultValue: null, $label: "nothing chosen" },
      { defaultValue: "low", $label: "an icon in the neutral tone" },
      { value: "normal", $label: "controlled" },
      { value: null, $label: "controlled none" },
      { value: "missing", $label: "an unknown value shows the placeholder" },
      { options: plain, defaultValue: "ios", $label: "options without icons" },
      { defaultValue: null, placeholder: "Pick a priority" },
      { popoverLabel: "Priority", $label: "popoverLabel (closed)" },
      { readOnly: true, value: "urgent", class: "cell", "data-testid": "priority" },
      { class: "cell", "data-testid": "priority", title: "dropped" },
    ],
  },
  PropertyStatus: {
    base: { "aria-label": "Status", defaultValue: "in-progress" },
    cases: [
      { defaultValue: null, $label: "no status yet" },
      { value: "done", $label: "controlled" },
      { value: null, $label: "controlled none" },
      { progress: 60, $label: "exact progress" },
      { value: "blocked", progress: 60, $label: "blocked ignores progress" },
      { labels: { "in-progress": "Building", done: "Shipped" }, $label: "a product's own words" },
      { statuses: ["to-do", "done"], value: "done" },
      { readOnly: true, value: "cancelled" },
      { defaultValue: null, placeholder: "No status" },
      { class: "cell", "data-testid": "status" },
    ],
  },
  PropertyDate: {
    base: { "aria-label": "Due date", defaultValue: "2026-06-07" },
    cases: [
      { defaultValue: null, $label: "no date" },
      { value: "2026-12-24T09:30", $label: "controlled ISO with a time" },
      { value: new Date(2026, 0, 5), $label: "controlled Date" },
      { value: null, $label: "controlled none" },
      { value: "not a date", $label: "an unreadable string shows the placeholder" },
      { format: { month: "short", day: "numeric" }, $label: "own format" },
      { format: { dateStyle: "full" } },
      { minDate: new Date(2026, 5, 1), maxDate: new Date(2026, 5, 30) },
      { readOnly: true, value: "2026-06-07", class: "cell", "data-testid": "due" },
      { defaultValue: null, placeholder: "Set a date" },
    ],
  },
  PropertyPeople: {
    base: { "aria-label": "Assignee", options: people, defaultValue: ["alex", "sun"] },
    cases: [
      { defaultValue: [], $label: "nobody: the placeholder and the +" },
      { value: ["linh"], $label: "controlled" },
      { value: ["ghost", "sun"], $label: "unknown values are left out" },
      { single: true, defaultValue: ["sun"], $label: "single" },
      { addLabel: "Assign someone" },
      { "aria-label": undefined, $label: "no name: the + says Add" },
      { popoverLabel: "Team", $label: "popoverLabel (closed)" },
      { readOnly: true, value: [], placeholder: "Nobody" },
      { class: "cell", "data-testid": "people", title: "dropped" },
    ],
  },
  PropertyTags: {
    base: { "aria-label": "Labels", options: tags, defaultValue: ["ds", "ui"] },
    cases: [
      { defaultValue: [], $label: "no labels" },
      { value: ["research"], $label: "a label without a theme is neutral" },
      { onCreate: noop, $label: "onCreate (closed)" },
      { addLabel: "Add a label" },
      { readOnly: true, value: ["ds", "research"] },
      { defaultValue: [], placeholder: { $: "em", children: "No labels" }, $label: "a node placeholder" },
      { class: "cell", "data-testid": "labels" },
    ],
  },
} satisfies ParitySpec;
