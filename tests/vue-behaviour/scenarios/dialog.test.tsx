/**
 * Wave 3, group 2: Dialog, ModalForm, BottomSheet and SidePanel (tests/vue-behaviour/harness.ts). The overlays render
 * nothing on the server, so their open state is compared here: the portalled panel, focus moves, the Tab trap, Escape,
 * `inert` on the page and focus back on the opener.
 *
 * A modal's scrim covers the harness's parking spot (where the pointer rests after a click), so a modal is opened from
 * the keyboard (Tab to the trigger, Enter) and only a click that closes it is a click.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const sortItems = [
  { id: "name", label: "Name", icon: "icon-type-01-line" as const },
  { id: "date", label: "Date modified", caption: "Newest first", icon: "icon-calendar-line" as const },
  { id: "size", label: "Size", icon: "icon-hard-drive-line" as const, disabled: true },
];

type Draft = { open: boolean; error: boolean };

export const scenarios: Scenario[] = [
  {
    name: "Dialog: opened from a button, Tab and Shift+Tab stay inside, Escape closes it and focus returns",
    react: (record) => reactState(false, (open, set) => (
      <div>
        <R.Button onClick={() => set(true)}>Delete project</R.Button>
        <R.Dialog open={open} onOpenChange={(next) => { record("openChange", next); set(next); }} theme="negative" title="Delete project?" description="Its files and tokens go with it."
          primaryAction={{ label: "Delete", level: "danger", onClick: () => record("delete") }} secondaryAction={{ label: "Cancel" }} />
      </div>
    )),
    vue: (record) => vueState(false, (open, set) => h("div", [
      h(V.Button, { onClick: () => set(true) }, () => "Delete project"),
      h(V.Dialog, {
        open, onOpenChange: (next: boolean) => { record("openChange", next); set(next); }, theme: "negative", title: "Delete project?", description: "Its files and tokens go with it.",
        primaryAction: { label: "Delete", level: "danger", onClick: () => record("delete") }, secondaryAction: { label: "Cancel" },
      }),
    ])),
    // Enter opens it on the primary action; Tab from the last stop wraps to Cancel, Shift+Tab from the first back to Delete.
    steps: [{ press: "{Tab}" }, { press: "{Enter}" }, { press: "{Tab}" }, { press: "{Shift>}{Tab}{/Shift}" }, { press: "{Escape}" }],
  },
  {
    name: "ModalForm: a submit with an empty required field focuses that field and announces it",
    react: (record) => reactState<Draft>({ open: false, error: false }, (draft, set) => (
      <div>
        <R.Button onClick={() => set({ open: true, error: false })}>New project</R.Button>
        <R.ModalForm open={draft.open} onOpenChange={(next) => { record("openChange", next); set({ ...draft, open: next }); }} title="Create a project"
          primaryAction={{ label: "Create project" }} secondaryAction={{ label: "Cancel" }} onSubmit={() => { record("submit"); set({ ...draft, error: true }); }}>
          <label>Name <input name="name" required aria-invalid={draft.error ? "true" : undefined} /></label>
        </R.ModalForm>
      </div>
    )),
    vue: (record) => vueState<Draft>({ open: false, error: false }, (draft, set) => h("div", [
      h(V.Button, { onClick: () => set({ open: true, error: false }) }, () => "New project"),
      h(V.ModalForm, {
        open: draft.open, onOpenChange: (next: boolean) => { record("openChange", next); set({ ...draft, open: next }); }, title: "Create a project",
        primaryAction: { label: "Create project" }, secondaryAction: { label: "Cancel" }, onSubmit: () => { record("submit"); set({ ...draft, error: true }); },
      }, () => [h("label", ["Name ", h("input", { name: "name", required: true, "aria-invalid": draft.error ? "true" : undefined })])]),
    ])),
    // Opens on its first field; Tab twice reaches Create project; Enter submits; the live region speaks a frame later.
    steps: [{ press: "{Tab}" }, { press: "{Enter}" }, { press: "{Tab}" }, { press: "{Tab}" }, { press: "{Enter}" }, { wait: 200 }, { press: "{Escape}" }],
  },
  {
    name: "BottomSheet: an action sheet closes with its close button, then a row picks and closes it",
    react: (record) => reactState(false, (open, set) => (
      <div>
        <R.Button onClick={() => set(true)}>Sort</R.Button>
        <R.BottomSheet open={open} onOpenChange={(next) => { record("openChange", next); set(next); }} title="Sort by" type="action" items={sortItems} selectedId="name"
          onSelect={(item) => record("select", item.id)} />
      </div>
    )),
    vue: (record) => vueState(false, (open, set) => h("div", [
      h(V.Button, { onClick: () => set(true) }, () => "Sort"),
      h(V.BottomSheet, {
        open, onOpenChange: (next: boolean) => { record("openChange", next); set(next); }, title: "Sort by", type: "action", items: sortItems, selectedId: "name",
        onSelect: (item: { id: string }) => record("select", item.id),
      }),
    ])),
    // The sheet focuses itself; Close returns focus to Sort, Enter reopens it, a row emits select and closes it.
    steps: [{ press: "{Tab}" }, { press: "{Enter}" }, { click: ".zen-bottom-sheet__close button" }, { press: "{Enter}" }, { click: ".zen-bottom-sheet__item", nth: 1 }],
  },
  {
    name: "SidePanel: a docked panel opened from a button closes on Escape from the page",
    react: (record) => reactState(false, (open, set) => (
      <div>
        <R.Button onClick={() => set(true)}>Filters</R.Button>
        <R.SidePanel open={open} onOpenChange={(next) => { record("openChange", next); set(next); }} title="Filters" description="Narrow the list down.">Panel contents</R.SidePanel>
      </div>
    )),
    vue: (record) => vueState(false, (open, set) => h("div", [
      h(V.Button, { onClick: () => set(true) }, () => "Filters"),
      h(V.SidePanel, { open, onOpenChange: (next: boolean) => { record("openChange", next); set(next); }, title: "Filters", description: "Narrow the list down." }, () => "Panel contents"),
    ])),
    steps: [{ click: "button" }, { press: "{Escape}" }],
  },
  {
    name: "SidePanel: a modal panel opens on its close button and Escape returns focus to the opener",
    react: (record) => reactState(false, (open, set) => (
      <div>
        <R.Button onClick={() => set(true)}>Details</R.Button>
        <R.SidePanel type="modal" open={open} onOpenChange={(next) => { record("openChange", next); set(next); }} title="Order 1042" description="Placed today.">Two items</R.SidePanel>
      </div>
    )),
    vue: (record) => vueState(false, (open, set) => h("div", [
      h(V.Button, { onClick: () => set(true) }, () => "Details"),
      h(V.SidePanel, { type: "modal", open, onOpenChange: (next: boolean) => { record("openChange", next); set(next); }, title: "Order 1042", description: "Placed today." }, () => "Two items"),
    ])),
    steps: [{ press: "{Tab}" }, { press: "{Enter}" }, { press: "{Escape}" }],
  },
];

describeBehaviour("dialog", scenarios);
