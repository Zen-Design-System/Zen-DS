/**
 * Wave 4, group 2: PropertyField and its value cells (tests/vue-behaviour/harness.ts). BadgeStatus is static: its
 * server HTML (vue-parity) is the whole of it.
 *
 * - PropertyStatus and PropertySelect: the cell opens its Popover on the chosen option, ↓ / End move, Enter picks it
 *   (focus back on the cell), and Escape closes a reopened list with focus on the cell and the value kept.
 * - PropertyText: a click turns the value into an input, typing replaces it and Enter saves; Enter edits again and
 *   Escape keeps the saved text. Focus returns to the value both times.
 * - PropertyPeople: the + after the row's label (drawn after mount) opens the picker on its Search; typing filters, ↓
 *   and Enter add a person, Escape closes it with focus back on the +.
 * - PropertyTags: a query no label has offers Create, Enter creates it (the parent adds the label and applies it), a
 *   click on the + closes the open list.
 * - PropertyDate: the cell opens the Date Picker on its day, a day takes a click (focus back on the cell), Enter reopens
 *   it and Escape closes it.
 * - Read-only rows stay inert: clicks on their values change nothing, Tab skips them; an app's own `action` + runs.
 *
 * Timing: the + and the chips' remove buttons are icon buttons with tooltips whose warm window the core shares between
 * the libraries, so the scenarios that reach them first wait it out (as the Tooltip scenarios do). The Date Picker gets a
 * fixed day: it opens on June 2026, which holds no today ring. Icons are from the core set, so no icon bucket loads.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

/** Longer than the tooltip warm window (600 ms). */
const COLD = 700;
const people = [{ value: "alex", label: "Alex Duong" }, { value: "sun", label: "Sun Hung" }, { value: "linh", label: "Linh Tran" }];
const priority = [
  { value: "urgent", label: "Urgent", icon: "icon-flag-01-line" as const, tone: "negative" as const },
  { value: "normal", label: "Normal", icon: "icon-flag-01-line" as const, tone: "warning" as const },
  { value: "low", label: "Low", icon: "icon-flag-01-line" as const },
];
type Labels = { options: { value: string; label: string; theme: "blue" | "orange" | "neutral" }[]; value: string[] };
const labels: Labels = { options: [{ value: "ds", label: "Design System", theme: "blue" }, { value: "ui", label: "UI Design", theme: "orange" }], value: ["ds"] };
const withCreated = (state: Labels, name: string): Labels => ({ options: [...state.options, { value: "created", label: name, theme: "neutral" }], value: [...state.value, "created"] });
const plus = ".zen-property-field__label button";
const cell = "button.zen-property-value";

export const scenarios: Scenario[] = [
  {
    name: "PropertyStatus: the cell opens the steps on the current one, ↓ and Enter pick the next, Escape closes a reopened list on the cell",
    react: (record) => (
      <R.PropertyField label="Status"><R.PropertyStatus defaultValue="to-do" onValueChange={(next) => record("valueChange", next)} /></R.PropertyField>
    ),
    vue: (record) => h(V.PropertyField, { label: "Status" }, () => h(V.PropertyStatus, { defaultValue: "to-do", onValueChange: (next: string) => record("valueChange", next) })),
    steps: [{ click: cell }, { press: "{ArrowDown}" }, { press: "{Enter}" }, { press: "{Enter}" }, { press: "{ArrowDown}" }, { press: "{Escape}" }],
  },
  {
    name: "PropertySelect: Tab and Enter open a controlled list, End and Enter pick the last option, Escape closes it again",
    react: (record) => reactState<string | null>("urgent", (value, set) => (
      <R.PropertySelect aria-label="Priority" options={priority} value={value} onValueChange={(next) => { record("valueChange", next); set(next); }} />
    )),
    vue: (record) => vueState<string | null>("urgent", (value, set) => h(V.PropertySelect, {
      "aria-label": "Priority", options: priority, value,
      onValueChange: (next: string) => { record("valueChange", next); set(next); },
    })),
    steps: [{ press: "{Tab}" }, { press: "{Enter}" }, { press: "{End}" }, { press: "{Enter}" }, { press: "{Enter}" }, { press: "{Escape}" }],
  },
  {
    name: "PropertyText: a click edits in place, Enter saves, Enter edits again and Escape keeps the saved text",
    react: (record) => (
      <R.PropertyField label="Sprint"><R.PropertyText defaultValue="Sprint 42" onValueChange={(next) => record("valueChange", next)} /></R.PropertyField>
    ),
    vue: (record) => h(V.PropertyField, { label: "Sprint" }, () => h(V.PropertyText, { defaultValue: "Sprint 42", onValueChange: (next: string) => record("valueChange", next) })),
    steps: [{ click: cell }, { press: "Sprint 43" }, { press: "{Enter}" }, { press: "{Enter}" }, { press: "Nope" }, { press: "{Escape}" }],
  },
  {
    name: "PropertyPeople: the + after the label opens the picker, typing filters, ↓ and Enter add a person, Escape returns to the +",
    react: (record) => (
      <R.PropertyField label="Assignee"><R.PropertyPeople options={people} defaultValue={["alex"]} onValueChange={(next) => record("valueChange", next)} /></R.PropertyField>
    ),
    vue: (record) => h(V.PropertyField, { label: "Assignee" }, () => h(V.PropertyPeople, { options: people, defaultValue: ["alex"], onValueChange: (next: string[]) => record("valueChange", next) })),
    steps: [{ wait: COLD }, { click: plus }, { press: "Li" }, { press: "{ArrowDown}" }, { press: "{Enter}" }, { press: "{Escape}" }],
  },
  {
    name: "PropertyTags: a new query offers Create, Enter creates the label, a click on the + closes the list",
    react: (record) => reactState(labels, (state, set) => (
      <R.PropertyField label="Labels">
        <R.PropertyTags options={state.options} value={state.value}
          onValueChange={(next) => { record("valueChange", next); set({ ...state, value: next }); }}
          onCreate={(name) => { record("create", name); set(withCreated(state, name)); }} />
      </R.PropertyField>
    )),
    vue: (record) => vueState(labels, (state, set) => h(V.PropertyField, { label: "Labels" }, () => h(V.PropertyTags, {
      options: state.options, value: state.value,
      onValueChange: (next: string[]) => { record("valueChange", next); set({ ...state, value: next }); },
      onCreate: (name: string) => { record("create", name); set(withCreated(state, name)); },
    }))),
    steps: [{ wait: COLD }, { click: plus }, { press: "QA" }, { press: "{ArrowDown}" }, { press: "{Enter}" }, { click: plus }],
  },
  {
    name: "PropertyDate: the cell opens the calendar on its day, a day takes a click, Enter reopens it and Escape closes it",
    react: (record) => (
      <R.PropertyField label="Due date"><R.PropertyDate defaultValue="2026-06-07" onValueChange={(date) => record("valueChange", date?.toDateString() ?? null)} /></R.PropertyField>
    ),
    vue: (record) => h(V.PropertyField, { label: "Due date" }, () => h(V.PropertyDate, {
      defaultValue: "2026-06-07", onValueChange: (date: Date | null) => record("valueChange", date?.toDateString() ?? null),
    })),
    steps: [{ wait: COLD }, { click: cell }, { click: 'button[aria-label="Tuesday, June 9, 2026"]' }, { press: "{Enter}" }, { press: "{Escape}" }],
  },
  {
    name: "PropertyField: an action's + runs, read-only values take no click, Tab skips them to the editable one",
    react: (record) => (
      <div>
        <R.PropertyField label="Subtasks" action={{ label: "Add a subtask", onClick: () => record("action") }}><R.PropertyText readOnly defaultValue="3 open" /></R.PropertyField>
        <R.PropertyField label="Status"><R.PropertyStatus readOnly value="done" onValueChange={(next) => record("valueChange", next)} /></R.PropertyField>
        <R.PropertyField label="Assignee"><R.PropertyPeople readOnly options={people} value={["alex", "sun"]} onValueChange={(next) => record("valueChange", next)} /></R.PropertyField>
        <R.PropertyField label="Sprint"><R.PropertyText defaultValue="Sprint 42" /></R.PropertyField>
      </div>
    ),
    vue: (record) => h("div", [
      h(V.PropertyField, { label: "Subtasks", action: { label: "Add a subtask", onClick: () => record("action") } }, () => h(V.PropertyText, { readOnly: true, defaultValue: "3 open" })),
      h(V.PropertyField, { label: "Status" }, () => h(V.PropertyStatus, { readOnly: true, value: "done", onValueChange: (next: string) => record("valueChange", next) })),
      h(V.PropertyField, { label: "Assignee" }, () => h(V.PropertyPeople, { readOnly: true, options: people, value: ["alex", "sun"], onValueChange: (next: string[]) => record("valueChange", next) })),
      h(V.PropertyField, { label: "Sprint" }, () => h(V.PropertyText, { defaultValue: "Sprint 42" })),
    ]),
    steps: [{ wait: COLD }, { click: plus }, { click: ".zen-property-value[data-type=status]" }, { click: ".zen-tag" }, { press: "{Tab}" }],
  },
];

describeBehaviour("property-field", scenarios);
