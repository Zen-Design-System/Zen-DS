/**
 * Wave 3, group 3: Popover and Menu (tests/vue-behaviour/harness.ts). An open Popover renders on the server too, but its
 * placement, focus moves, light dismiss and Escape only happen in the browser; the open Menu is portalled, so its whole
 * open state is compared here.
 *
 * The Popover screen keeps its trigger in a ref (`anchorRef`), so each side is a small component of its own. Icons are
 * from the core set, so no lazy icon bucket loads while the steps run.
 */
import { useRef, useState } from "react";
import { defineComponent, h, ref, shallowRef, type PropType } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import type { Record, Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const sortBy = [
  { id: "updated", label: "Last updated", leading: "icon-clock-line" as const },
  { id: "name", label: "Name", leading: "icon-table-line" as const },
  { id: "size", label: "File size", leading: "icon-image-line" as const, disabled: true },
  { id: "status", label: "Status", leading: "icon-list-line" as const },
];
const marked = (chosen: string) => sortBy.map((item) => ({ ...item, selected: item.id === chosen }));
const tags = [{ id: "design", label: "Design" }, { id: "research", label: "Research" }, { id: "docs", label: "Docs" }];

const actions = [
  { id: "duplicate", label: "Duplicate", icon: "icon-table-line" as const, shortcut: "⌘D" },
  { id: "rename", label: "Rename", icon: "icon-list-line" as const, caption: "Change the file name" },
  { type: "separator" as const },
  { type: "group" as const, label: "Share", items: [{ id: "link", label: "Copy link", icon: "icon-image-line" as const }] },
  { id: "delete", label: "Delete", icon: "icon-clock-line" as const, danger: true },
];

/** A Sort button, its Popover (opened from the button, focus moved inside) and a button elsewhere on the page. */
function ReactPopoverScreen({ record }: { record: Record }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState("updated");
  return (
    <div style={{ position: "relative" }}>
      <R.Button ref={trigger} onClick={() => setOpen(!open)}>Sort</R.Button>
      <R.Popover open={open} anchorRef={trigger} label="Sort by" autoFocus items={marked(chosen)}
        onSelect={(item) => { record("select", item.id); setChosen(item.id); }}
        onOpenChange={(next) => { record("openChange", next); setOpen(next); }} />
      <button type="button" className="elsewhere">Elsewhere</button>
    </div>
  );
}

const VuePopoverScreen = defineComponent({
  props: { record: { type: Function as PropType<Record>, required: true } },
  setup(props) {
    const trigger = shallowRef(null);
    const open = ref(false);
    const chosen = ref("updated");
    return () => h("div", { style: { position: "relative" } }, [
      h(V.Button, { ref: trigger, onClick: () => { open.value = !open.value; } }, () => "Sort"),
      h(V.Popover, {
        open: open.value, anchorRef: trigger, label: "Sort by", autoFocus: true, items: marked(chosen.value),
        onSelect: (item: { id: string }) => { props.record("select", item.id); chosen.value = item.id; },
        onOpenChange: (next: boolean) => { props.record("openChange", next); open.value = next; },
      }),
      h("button", { type: "button", class: "elsewhere" }, "Elsewhere"),
    ]);
  },
});

export const scenarios: Scenario[] = [
  {
    name: "Popover: the trigger opens it on the selected item, ↓ and Enter pick one, Escape closes it with focus back on the trigger",
    react: (record) => <ReactPopoverScreen record={record} />,
    vue: (record) => h(VuePopoverScreen, { record }),
    // ↓ from Last updated skips nothing (Name is next); Enter picks Name and the list stays open; Escape closes it.
    steps: [{ click: "button.zen-button" }, { press: "{ArrowDown}" }, { press: "{Enter}" }, { press: "{ArrowDown}" }, { press: "{Escape}" }],
  },
  {
    name: "Popover: a press outside closes it",
    react: (record) => <ReactPopoverScreen record={record} />,
    vue: (record) => h(VuePopoverScreen, { record }),
    steps: [{ click: "button.zen-button" }, { click: "button.elsewhere" }],
  },
  {
    name: "PopoverManualAddNew: a new value shows the create row and Enter creates it, Clear empties the query, ↓ and Enter pick an option",
    react: (record) => (
      <R.PopoverManualAddNew open autoFocus items={tags} onSearchChange={(value) => record("searchChange", value)}
        onCreate={(value) => record("create", value)} onSelect={(item) => record("select", item.id)} />
    ),
    vue: (record) => h(V.PopoverManualAddNew, {
      open: true, autoFocus: true, items: tags,
      onSearchChange: (value: string) => record("searchChange", value),
      onCreate: (value: string) => record("create", value),
      onSelect: (item: { id: string }) => record("select", item.id),
    }),
    // It opens with focus in its search field (autoFocus), so the typing goes there.
    steps: [{ press: "Ops" }, { press: "{Enter}" }, { click: ".zen-search__clear" }, { press: "des" }, { press: "{ArrowDown}" }, { press: "{Enter}" }],
  },
  {
    name: "Menu: Enter on its button opens it on the first item, ↓ and Enter choose one, ↑ reopens it on the last, Escape closes it",
    react: (record) => (
      <R.Menu trigger={<R.Button>Actions</R.Button>} items={actions}
        onSelect={(item) => record("select", item.id)} onOpenChange={(open) => record("openChange", open)} />
    ),
    vue: (record) => h(V.Menu, {
      items: actions,
      onSelect: (item: { id: string }) => record("select", item.id),
      onOpenChange: (open: boolean) => record("openChange", open),
    }, { trigger: () => h(V.Button, null, () => "Actions") }),
    steps: [{ press: "{Tab}" }, { press: "{Enter}" }, { press: "{ArrowDown}" }, { press: "{Enter}" }, { press: "{ArrowUp}" }, { press: "c" }, { press: "{Escape}" }],
  },
  {
    name: "Menu: a click opens it, a click on an item chooses it, a click outside closes it",
    react: (record) => (
      <div>
        <R.Menu trigger={<R.IconButton icon="icon-plus-line" aria-label="More actions" tooltip={false} />} items={actions} align="end"
          onSelect={(item) => record("select", item.id)} onOpenChange={(open) => record("openChange", open)} />
        <button type="button" className="elsewhere">Elsewhere</button>
      </div>
    ),
    vue: (record) => h("div", [
      h(V.Menu, {
        items: actions, align: "end",
        onSelect: (item: { id: string }) => record("select", item.id),
        onOpenChange: (open: boolean) => record("openChange", open),
      }, { trigger: () => h(V.IconButton, { icon: "icon-plus-line", "aria-label": "More actions", tooltip: false }) }),
      h("button", { type: "button", class: "elsewhere" }, "Elsewhere"),
    ]),
    steps: [{ click: "button.zen-button" }, { click: "[role=menuitem]", nth: 1 }, { click: "button.zen-button" }, { click: "button.elsewhere" }],
  },
  {
    name: "Menu: on a phone it opens as an action Bottom Sheet, ↓ and Enter choose an item",
    react: (record) => (
      <div data-breakpoint="mobile">
        <R.Menu trigger={<R.Button>Actions</R.Button>} items={actions}
          onSelect={(item) => record("select", item.id)} onOpenChange={(open) => record("openChange", open)} />
      </div>
    ),
    vue: (record) => h("div", { "data-breakpoint": "mobile" }, [
      h(V.Menu, {
        items: actions,
        onSelect: (item: { id: string }) => record("select", item.id),
        onOpenChange: (open: boolean) => record("openChange", open),
      }, { trigger: () => h(V.Button, null, () => "Actions") }),
    ]),
    // The sheet's scrim covers the harness's parking spot, so it is driven from the keyboard.
    steps: [{ press: "{Tab}" }, { press: "{Enter}" }, { press: "{ArrowDown}" }, { press: "{Enter}" }],
  },
];

describeBehaviour("popover-menu", scenarios);
