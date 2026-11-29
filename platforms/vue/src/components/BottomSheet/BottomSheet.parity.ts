import type { ParitySpec } from "../../../parity";

const noop = () => {};

/*
 * A BottomSheet renders nothing on the server (React waits for `document` and the overlay host; Vue for its mount), so
 * these cases prove that the server HTML stays empty on both sides. The open sheet, its rows (SheetActionRow) and its
 * footer are compared in the browser (tests/vue-behaviour/scenarios/dialog.tsx).
 */
export default {
  BottomSheet: {
    slots: ["header", "search", "footer"],
    // The playground: an action sheet with icons, a caption, a destructive row and a selection.
    base: {
      title: "Sort by",
      type: "action",
      items: [
        { id: "name", label: "Name", icon: "icon-type-01-line" },
        { id: "date", label: "Date modified", caption: "Newest first", icon: "icon-calendar-line" },
        { id: "delete", label: "Delete", icon: "icon-trash-line", destructive: true },
      ],
      selectedId: "name",
    },
    cases: [
      { open: false },
      { type: "modal", items: undefined, children: { $: "p", children: "Contents" }, primaryAction: { label: "Apply" }, secondaryAction: { label: "Cancel" } },
      { type: "modal", items: undefined, onSubmit: noop, footer: { $: "p", children: "Footer" }, children: { $: "p", children: "Fields" } },
      { header: { $: "p", children: "Header" }, search: { $: "p", children: "Search" }, inline: true },
      { size: "max", keepOpen: true, closeLabel: "Dismiss", class: "sheet", "data-testid": "sheet" },
    ],
  },
} satisfies ParitySpec;
