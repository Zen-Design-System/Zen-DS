import type { ParitySpec } from "../../../parity";

// The playground's Sheet Table (PlatformSheetTablePlayground, "Card props"): a props reference with a width on every column
// but the description and a minimum width. Columns are data, so the cells come from each column's `content` (code, keys,
// text) or a `cell` function that returns text; SheetCode, SheetKey and SheetKeys are compared on their own below.
const props = [
  { id: "theme", type: '"shadow" | "default" | "pale" | "border"', fallback: '"shadow"', description: "Figma Theme, picked by where the card sits." },
  { id: "color", type: '"neutral" | "brand" | "accent"', fallback: '"neutral"', description: "Figma Color, for the pale, subtle and solid themes." },
  { id: "surface?", type: '"default" | "alt"', fallback: null, description: "Figma Surface on Default and Border." },
  { id: "onClick?", type: "(event: MouseEvent | KeyboardEvent) => void", fallback: "", description: "Makes the whole card one action." },
];
const columns = [
  { id: "id", header: "Prop", width: "18%", content: "code" },
  { id: "type", header: "Type", width: "34%", content: "code" },
  { id: "fallback", header: "Default", width: "12%", content: "code" },
  { id: "description", header: "Description" },
];
const shortcuts = [
  { id: "tab", keys: "Tab / Shift + Tab", action: "Moves focus to the next or the previous card." },
  { id: "enter", keys: "Enter / Space", action: "Activates the focused card, as a click does." },
  { id: "arrows", keys: "→ / ←", action: "Moves between the options of a group." },
  { id: "goto", keys: "G then I", action: "Opens the inbox." },
  { id: "esc", keys: "Esc", action: "Closes the card's More menu." },
];
const keyColumns = [
  { id: "keys", header: "Key", width: "32%", content: "keys" },
  { id: "action", header: "Action" },
];

export default {
  SheetTable: {
    base: { "aria-label": "Card props", rows: props, columns, minWidth: "680px" },
    cases: [
      { minWidth: undefined, $label: "no minimum width" },
      { caption: "Card props", $label: "a visible caption replaces aria-label" },
      { caption: { $: "strong", children: "Card props" }, $label: "node caption" },
      { "aria-labelledby": "props-heading", "aria-describedby": "props-help", $label: "the table's own aria attributes" },
      { id: "props", class: "wide", style: { marginTop: "4px" }, "data-testid": "sheet", title: "Card props", $label: "attributes reach the scroll box" },
      { rows: [], empty: "This component has no props of its own.", $label: "empty: text" },
      { rows: [], empty: { $: "TableText", children: "This component has no props of its own." }, $label: "empty: a TableText" },
      { rows: [], $label: "no rows, no empty content" },
      { empty: "Not shown", $label: "empty content with rows: not shown" },
      { rows: shortcuts, columns: keyColumns, "aria-label": "Keyboard", minWidth: undefined, $label: "keyboard reference: keys" },
      { columns: [{ id: "id", header: "Prop", bold: true }, { id: "description", header: "Description", content: "text" }], $label: "text columns, bold names" },
      { columns: [{ id: "name", header: "Prop", field: "id", content: "code" }, { id: "about", header: "About", field: "description" }], $label: "columns that read another field" },
      { columns: [{ id: "id", header: "Prop", cell: (row: { id: string }, index: number) => `${index + 1}. ${row.id.toUpperCase()}` }, { id: "type", header: "Type", cell: () => null }], $label: "cell functions" },
      { rows: [{ id: 7, value: 0 }, { id: 8, value: false }, { id: 9, value: "" }, { id: 10 }], columns: [{ id: "value", header: "Value" }, { id: "code", header: "Code", field: "value", content: "code" }], $label: "numbers, false, empty and missing values" },
      { rows: props.map(({ id: _id, ...row }) => row), columns: [{ id: "type", header: "Type", content: "code" }], $label: "rows without ids: positions" },
      { getRowId: (row: { id: string }) => `row-${row.id}`, $label: "own row ids" },
      { rows: ["plain", 42, null], columns: [{ id: "value", header: "Value" }], $label: "rows that are not objects" },
    ],
  },
  SheetCode: {
    base: { children: '"shadow" | "default" | "pale"' },
    cases: [
      { children: [{ $: "strong", children: "theme" }, "?"], $label: "node content" },
      { id: "dropped", class: "dropped", style: { color: "red" }, "data-testid": "code", $label: "only data-* reach the root" },
    ],
  },
  SheetKey: {
    base: { children: "Shift" },
    cases: [
      { children: "→", $label: "an arrow" },
      { children: { $: "span", children: "Esc" }, $label: "node content" },
      { id: "dropped", class: "dropped", "data-testid": "key", $label: "only data-* reach the root" },
    ],
  },
  SheetKeys: {
    base: { value: "Shift + Tab / Tab" },
    cases: [
      { value: "G then I", $label: "a sequence" },
      { value: "Esc", $label: "one key" },
      { value: "→ / ←", $label: "arrows" },
      { value: "Ctrl+K", $label: "no spaces around +" },
      { value: "  Enter  /  Space  ", $label: "extra spaces" },
      { value: "", $label: "empty" },
      { value: "Cmd + Shift + P then Enter", $label: "a chord then a key" },
      { id: "dropped", class: "dropped", "data-testid": "keys", $label: "only data-* reach the root" },
    ],
  },
} satisfies ParitySpec;
