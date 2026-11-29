/**
 * Wave 3, group 5: Input and Search (tests/vue-behaviour/harness.ts). Text fields report every keystroke as valueChange
 * and keep a controlled value in step with their parent (the character count follows); NumberField steps with ↑/↓ and
 * stops at max; Search's clear button empties the field and keeps focus in it; SelectField opens from the keyboard, moves
 * through its options and picks one (focus back on the trigger, the hidden select holds the value); AutocompleteField's
 * list filters as its search field is typed into and Escape hands focus back to Add Item. Fields with a list have an
 * `id`: a closed list's aria-controls names an element neither library draws, so a generated id there would differ.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const roles = [{ label: "Viewer", value: "viewer" }, { label: "Editor", value: "editor" }, { label: "Owner", value: "owner" }];
const components = [
  { id: "button", label: "Button" }, { id: "chip", label: "Chip" }, { id: "input", label: "Input" },
  { id: "popover", label: "Popover" }, { id: "search", label: "Search" }, { id: "tag", label: "Tag" },
];

export const scenarios: Scenario[] = [
  {
    name: "InputField: a controlled field takes typing and a clear, its count follows",
    react: (record) => reactState("", (value, set) => (
      <R.InputField label="Name" placeholder="Enter your name" value={value} characterLimit maxLength={20} onValueChange={(next) => { record("valueChange", next); set(next); }} />
    )),
    vue: (record) => vueState("", (value, set) => h(V.InputField, {
      label: "Name", placeholder: "Enter your name", value, characterLimit: true, maxLength: 20,
      onValueChange: (next: string) => { record("valueChange", next); set(next); },
    })),
    steps: [{ click: "input" }, { press: "Ava" }, { press: "{Backspace}{Backspace}{Backspace}" }],
  },
  {
    name: "NumberField: ↑ and ↓ step the value and stop at max",
    react: (record) => <R.NumberField label="Guests" defaultValue={4} min={0} max={5} onValueChange={(next) => record("valueChange", next)} />,
    vue: (record) => h(V.NumberField, { label: "Guests", defaultValue: 4, min: 0, max: 5, onValueChange: (next: number | null) => record("valueChange", next) }),
    steps: [{ click: "input" }, { press: "{ArrowUp}" }, { press: "{ArrowUp}" }, { press: "{ArrowDown}" }, { press: "{ArrowDown}" }],
  },
  {
    name: "TextAreaField: typing and a line break reach the value and the count",
    react: (record) => <R.TextAreaField label="Notes" placeholder="Tell us more" characterLimit maxLength={50} onValueChange={(next) => record("valueChange", next)} />,
    vue: (record) => h(V.TextAreaField, { label: "Notes", placeholder: "Tell us more", characterLimit: true, maxLength: 50, onValueChange: (next: string) => record("valueChange", next) }),
    steps: [{ click: "textarea" }, { press: "Hi" }, { press: "{Enter}" }, { press: "Zen" }],
  },
  {
    name: "Search: typing shows the clear button, which empties the field and keeps focus",
    react: (record) => <R.Search placeholder="Search components" onValueChange={(next) => record("valueChange", next)} onClear={() => record("clear")} />,
    vue: (record) => h(V.Search, { placeholder: "Search components", onValueChange: (next: string) => record("valueChange", next), onClear: () => record("clear") }),
    steps: [{ click: "input" }, { press: "chip" }, { click: ".zen-search__clear" }, { press: "t" }],
  },
  {
    name: "SelectField: ↓ opens the list, ↓ moves, Enter picks and focus returns to the trigger",
    react: (record) => <R.SelectField id="role" label="Role" options={roles} onValueChange={(next) => record("valueChange", next)} />,
    vue: (record) => h(V.SelectField, { id: "role", label: "Role", options: roles, onValueChange: (next: string) => record("valueChange", next) }),
    steps: [{ press: "{Tab}" }, { press: "{ArrowDown}" }, { press: "{ArrowDown}" }, { press: "{Enter}" }, { press: "{ArrowDown}" }, { press: "{Escape}" }],
  },
  {
    name: "AutocompleteField: typing filters the list, Escape closes it on Add Item",
    react: (record) => <R.AutocompleteField id="stack" label="Components" options={components} defaultValue={["button"]} onValueChange={(next) => record("valueChange", next)} />,
    vue: (record) => h(V.AutocompleteField, { id: "stack", label: "Components", options: components, defaultValue: ["button"], onValueChange: (next: string[]) => record("valueChange", next) }),
    steps: [{ click: ".zen-autocomplete__add .zen-button" }, { press: "p" }, { press: "o" }, { press: "{Escape}" }],
  },
];

describeBehaviour("input", scenarios);
