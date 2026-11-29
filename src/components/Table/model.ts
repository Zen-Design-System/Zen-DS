import { fixedLayerSpace } from "../_shared/layer-space";
import type { IconName } from "../../icons/generated/names";
import { ISO_DAY } from "./tableDates";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/*
 * Table's framework-free part (the web core, src/core): sorting, selection, the row ids, which editor a column takes and
 * what a shorthand editor reads and writes, how a cell reads its row (content, media, trend), the cell and editor keys,
 * the bulk bar's groups and More menu, and the DOM helpers both frameworks run (focus a cell, measure the bar, place the
 * error bubble). React's Table and the Vue port's draw from it; nothing here imports React.
 */

export type TableAlign = "left" | "right";
export type TableSortDirection = "asc" | "desc";
export interface TableSort { columnId: string; direction: TableSortDirection }

/**
 * Figma Table/Cell/Default › Content (1603:23604): the primitive cell a column draws from its rows when it has no `cell`
 * — Text-Cell, Avatar-Cell, Photo-Cell, Basic-Icon-Cell, Dock-Icon-Cell, Badge-Cell, Tag-Cell, Trend-Cell,
 * Progress-Cell, Control-Cell (Checkbox, Toggle).
 */
export type TableCellContent = "text" | "avatar" | "photo" | "icon" | "dock-icon" | "badge" | "tag" | "trend" | "progress" | "checkbox" | "toggle" | "actions";

/** The shorthand `edit` of a column: the editor's type alone (`true` on the column means `"text"`). `"date"`: the row's
 *  field holds an ISO day ("2026-10-25"), shown in the locale's short form ("25/10") and picked in a DatePicker. */
export type TableCellEditorType = "text" | "number" | "select" | "tags" | "date";

export type TableTrendDirection = "up" | "down" | "neutral";

/** A cell of the table: its row's id and its column's id. */
export type TableActiveCell = { row: string; col: string };

/** What the model reads of a column (React's and Vue's TableColumn both fit). */
export interface TableColumnShape<E = unknown> {
  id: string;
  header?: unknown;
  cell?: unknown;
  cells?: Readonly<Record<string, unknown>>;
  content?: TableCellContent;
  field?: string;
  captionField?: string;
  mediaField?: string;
  bold?: boolean;
  edit?: E | TableCellEditorType | true;
}

/** A row's `id` (or `key`) field, else `row-<position>`. */
export function tableDefaultRowId(row: unknown, position: number | undefined): string {
  const own = row !== null && typeof row === "object" ? ((row as { id?: unknown }).id ?? (row as { key?: unknown }).key) : undefined;
  return typeof own === "string" || typeof own === "number" ? String(own) : `row-${position ?? -1}`;
}

/** A key that types a character (starts a text or number edit with it). */
export const tableIsPrintable = (event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }) => event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;

/** A row field as text: a string or a number, else nothing. */
export const tableTextOf = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : "");

/* ── sorting ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** A sortable header's next sort: ascending, then descending, then none. */
export const tableNextSort = (sort: TableSort | null | undefined, columnId: string): TableSort | null => sort?.columnId !== columnId ? { columnId, direction: "asc" } : sort.direction === "asc" ? { columnId, direction: "desc" } : null;

/** A header's sort state: its direction when it is the sorted column. */
export const tableSortedAs = (sort: TableSort | null | undefined, columnId: string): TableSortDirection | undefined => (sort?.columnId === columnId ? sort.direction : undefined);

/** The sort icon of a sortable header: an arrow for its direction, the up-down chevron when it is not sorted. */
export const tableSortIcon = (sorted: TableSortDirection | undefined): IconName => (sorted === "asc" ? "icon-arrow-up-line" : sorted === "desc" ? "icon-arrow-down-line" : "icon-chevron-selector-vertical-line");

/** A header's aria-sort: its direction, "none" on a sortable column that is not sorted, nothing otherwise. */
export const tableAriaSort = (sorted: TableSortDirection | undefined, sortable: boolean | undefined) => (sorted ? (sorted === "asc" ? "ascending" : "descending") : sortable ? "none" : undefined);

/* ── selection ───────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The checkboxes' state for the rows shown, and the next selection after Select all or a row's checkbox. */
export function tableSelection(ids: readonly string[], selectedIds: readonly string[]) {
  const selected = new Set(selectedIds);
  const allChecked = ids.length > 0 && ids.every((id) => selected.has(id));
  const someChecked = !allChecked && ids.some((id) => selected.has(id));
  return {
    selected,
    allChecked,
    someChecked,
    /** Select all rows: clears the rows shown when all are selected, else adds them. */
    toggleAll: () => (allChecked ? selectedIds.filter((id) => !ids.includes(id)) : [...new Set([...selectedIds, ...ids])]),
    /** A row's checkbox. */
    toggle: (id: string) => (selected.has(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]),
  };
}

/* ── columns and cells ───────────────────────────────────────────────────────────────────────────────────────────── */

/** A fixed column width (Figma FIXED cell) is also the header's min-width: auto table layout treats a <col> width only
 *  as a hint and squeezes it in a narrow container, so dates and names would wrap instead of the table scrolling. */
export function tableFixedWidth(width: string | undefined) {
  return width && !width.trim().endsWith("%") && width.trim() !== "auto" ? { minWidth: width } : undefined;
}

/** Anything clickable inside a cell (Tag with onClick, links, buttons, inputs, the Open button) keeps its own action;
 *  only a press on the cell itself — its padding or passive content — starts editing. */
export const TABLE_CELL_ACTION = "button, a[href], input, select, textarea, label, summary, [role=button], [role=link], [role=checkbox], [role=switch], [role=menuitem], [role=tab], [tabindex]:not([tabindex='-1']), [data-cell-action]";
export function tableOwnsClick(target: Element, cell: Element) {
  const hit = target.closest(TABLE_CELL_ACTION);
  return Boolean(hit && hit !== cell && cell.contains(hit));
}

/** A row that opens its item ignores a click that belongs to a control inside it, ends a text selection, or comes from a
 *  portal (a Menu, Popover or Dialog opened from the row). */
export function tableRowIgnoresClick(target: Element, row: Element) {
  return !row.contains(target) || tableOwnsClick(target, row) || Boolean(window.getSelection()?.toString());
}

/** A column's Content-slot layer for a value (`cells`), or undefined when it has none. */
export function tableLayerOf<N>(cells: Readonly<Record<string, N>> | undefined, value: unknown): N | undefined {
  const key = tableTextOf(value);
  return cells && key && Object.hasOwn(cells, key) && cells[key] !== null && cells[key] !== undefined ? cells[key] : undefined;
}

/** The fields a cell drawn from its row reads (no `cell`, no `cells` layer for its value). */
export function tableCellModel(column: TableColumnShape, row: unknown, index: number) {
  const record = (row ?? {}) as Record<string, unknown>;
  const value = record[column.field ?? column.id];
  const label = tableTextOf(value);
  return {
    value,
    label,
    caption: column.captionField ? tableTextOf(record[column.captionField]) || undefined : undefined,
    media: column.mediaField ? tableTextOf(record[column.mediaField]) : "",
    bold: column.bold ?? false,
    /** The accessible name of a control cell (progress, checkbox, toggle). */
    name: `${typeof column.header === "string" ? column.header : column.id}, row ${index + 1}`,
    content: column.content ?? "text",
  };
}

/** The values of a badge or tag cell: a list, or the one value. */
export const tableCellItems = (value: unknown) => (Array.isArray(value) ? value : [value]).map(tableTextOf).filter(Boolean);

/** A progress cell's value, held to 0–100. */
export const tableProgressValue = (value: unknown) => Math.max(0, Math.min(100, Number(value) || 0));

/** A trend cell's direction, from the sign of its text. */
export function tableTrendOf(label: string): TableTrendDirection {
  const number = Number.parseFloat(label.replace(/[^\d.+-]/g, ""));
  return label.trim().startsWith("-") || number < 0 ? "down" : number > 0 ? "up" : "neutral";
}

/** Figma Trend-Cell (1603:14279): a Medium Subtle Badge — Up green with icon-trend-up-01-line, Down red with
 *  icon-trend-down-01-line, Neutral grey with icon-minus-line. */
export function tableTrendLook(trend: TableTrendDirection) {
  const theme = trend === "up" ? "green" : trend === "down" ? "red" : "neutral";
  const icon: IconName = trend === "up" ? "icon-trend-up-01-line" : trend === "down" ? "icon-trend-down-01-line" : "icon-minus-line";
  return { theme, icon } as const;
}

export const tableInitials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]?.toUpperCase() ?? "").join("");

/**
 * A media cell's visual (Figma Avatar / Photo / Basic-Icon / Dock-Icon cell): Small over a Subtext, XSmall without. An
 * Avatar is Subtle, but Solid in the first column, the row's name (the user 2026-10-24: "cột giá trị đầu tiên trong bảng
 * nếu có dùng avatar thì không dùng subtle"; harness table/first-column-avatar-solid). A Dock Icon in the first column is
 * Small with or without a Subtext (the user 2026-10-25: "mặc định là size Small và khi có thêm caption thì phải luôn là
 * size Small"; harness table/first-column-dock-icon-small).
 */
export function tableCellVisual(content: "avatar" | "photo" | "icon" | "dock-icon", captioned: boolean, media: string, label: string, lead = false) {
  if (content === "icon") {
    // Without a picture field, Figma's Basic-Icon-Cell default (icon-face-smile-line).
    return { kind: "icon", name: (media || "icon-face-smile-line") as IconName, size: captioned ? "lg" : "base" } as const;
  }
  if (content === "dock-icon") return { kind: "dock-icon", icon: (media || undefined) as IconName | undefined, size: captioned || lead ? "sm" : "xs" } as const;
  return {
    kind: "avatar",
    size: captioned ? "sm" : "xs",
    shape: content === "photo" ? "square" : "circle",
    // Solid in the first column, the row's name; a photo stays Subtle there (Figma has no Theme=Photo × Background=Solid).
    background: lead && !media ? "solid" : "subtle",
    theme: media ? "photo" : "neutral",
    src: media || undefined,
    initials: media ? null : tableInitials(label),
  } as const;
}

/* ── editors ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The editor type a column takes from the Table's `editable`, by what it draws (Figma Table/Cell/Default State=Edit):
 * null for a column with its own `cell`, a checkbox or a toggle. A list of values edits as tags, a badge as a select
 * among the column's values, a number as a number, anything else as text. Zen Studio writes the same type on a column.
 */
export function tableEditorTypeFor(column: { cell?: unknown; cells?: unknown; content?: string; field?: string; id: string }, rows: readonly unknown[]): TableCellEditorType | null {
  if (column.cell) return null;
  // A layer per value is a closed set, like a component's variants.
  if (column.cells && typeof column.cells === "object") return "select";
  const content = column.content ?? "text";
  if (content === "checkbox" || content === "toggle" || content === "actions") return null;
  const field = column.field ?? column.id;
  const sample = rows.map((row) => (row as Record<string, unknown> | null)?.[field]).find((value) => value !== undefined && value !== null);
  if (content === "badge" || content === "tag") return Array.isArray(sample) ? "tags" : content === "badge" ? "select" : "text";
  if (content === "progress") return "number";
  if (typeof sample === "string" && ISO_DAY.test(sample.trim())) return "date";
  return typeof sample === "number" ? "number" : "text";
}

/** Per value of a picture or badge column, how its cells draw it (tableValueLooks). */
export type TableValueLooks = Map<string, { photo?: string; badge?: Readonly<Record<string, unknown>> }>;

/**
 * How each value of an avatar or photo column (with `mediaField`) or a badge column draws: its picture, or the Badge
 * overrides its row was given (`badgeOf`: Zen Studio's `Row[<id>]/<column>/Badge`), from the first row of that value that
 * has one. Undefined for any other column.
 */
export function tableValueLooks<T>(column: TableColumnShape, rows: T[], rowId: (row: T, index: number) => string, badgeOf?: (rowId: string) => Readonly<Record<string, unknown>> | undefined): TableValueLooks | undefined {
  const picture = (column.content === "avatar" || column.content === "photo") && column.mediaField ? column.mediaField : null;
  if (column.cell || (!picture && column.content !== "badge")) return undefined;
  const field = column.field ?? column.id;
  const looks: TableValueLooks = new Map();
  rows.forEach((row, index) => {
    const record = (row ?? {}) as Record<string, unknown>;
    const value = tableTextOf(record[field]);
    if (!value || looks.has(value)) return;
    if (picture) { const photo = tableTextOf(record[picture]); if (photo) looks.set(value, { photo }); return; }
    const badge = badgeOf?.(rowId(row, index));
    if (badge) looks.set(value, { badge });
  });
  return looks;
}

/** The editor a shorthand `edit` (or the Table's `editable`) builds over the row's field. */
export type TableShorthandEditor<T> =
  | { type: "tags"; value: (row: T) => string[]; suggestions: string[]; "aria-label": string; onCommit: (row: T, value: string[]) => void }
  | { type: "select"; value: (row: T) => string; options: Array<{ value: string; label: string; photoSrc?: string }>; "aria-label": string; onCommit: (row: T, value: string) => void }
  | { type: "date"; value: (row: T) => string; "aria-label": string; onCommit: (row: T, value: string) => void }
  | { type: "text" | "number"; value: (row: T) => string; "aria-label": string; onCommit: (row: T, value: string) => void };

/** How a shorthand editor saves: the row, the column, its field, the value, and other fields a pick brings (a photo). */
export type TableShorthandCommit<T, C> = (row: T, column: C, field: string, value: string | string[], also?: Record<string, unknown>) => void;

/** A column's editor: as written, else built from its shorthand type or the Table's `editable` over the row's field. */
export function tableEditorOf<T, E extends object, C extends TableColumnShape<E>>(column: C, rows: T[], tableEditable: boolean, commit: TableShorthandCommit<T, C>, looks?: TableValueLooks): E | TableShorthandEditor<T> | null {
  const edit = column.edit;
  if (edit && typeof edit === "object") return edit as E;
  const type = edit === true ? "text" : (edit as TableCellEditorType | undefined) ?? (tableEditable ? tableEditorTypeFor(column, rows) : null);
  if (!type) return null;
  const field = column.field ?? column.id;
  const read = (row: T) => (row as Record<string, unknown> | null)?.[field];
  const list = (row: T) => { const value = read(row); return (Array.isArray(value) ? value : value === undefined || value === null || value === "" ? [] : [value]).map(tableTextOf).filter(Boolean); };
  const label = typeof column.header === "string" ? column.header : column.id;
  if (type === "tags") {
    const suggestions = [...new Set(rows.flatMap(list))];
    return { type, value: list, suggestions, "aria-label": label, onCommit: (row, value) => commit(row, column, field, value) };
  }
  if (type === "select") {
    // An avatar or photo column: each option shows its value's picture, and a pick brings that picture to the row.
    const media = (column.content === "avatar" || column.content === "photo") && column.mediaField ? column.mediaField : null;
    const options = [...new Set([...Object.keys(column.cell ? {} : column.cells ?? {}), ...rows.flatMap(list)])].map((value) => {
      const photo = media ? looks?.get(value)?.photo : undefined;
      return photo ? { value, label: value, photoSrc: photo } : { value, label: value };
    });
    return { type, value: (row) => tableTextOf(read(row)), options, "aria-label": label,
      onCommit: (row, value) => commit(row, column, field, value, media ? { [media]: looks?.get(value)?.photo ?? "" } : undefined) };
  }
  if (type === "date") return { type, value: (row) => tableTextOf(read(row)), "aria-label": label, onCommit: (row, value) => commit(row, column, field, value) };
  return { type, value: (row) => tableTextOf(read(row)), "aria-label": label, onCommit: (row, value) => commit(row, column, field, value) };
}

/** A shorthand edit kept by the Table itself: numbers stay numbers. */
export const tableEditedValue = (was: unknown, value: string | string[]) => (typeof was === "number" && typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : value);

/** The rows as given with the Table's own edits laid over them (by row id). */
export function tableEditedRows<T>(given: T[], edits: Map<string, Record<string, unknown>>, givenId: (row: T, index: number) => string): T[] {
  return edits.size === 0 ? given : given.map((row, index) => {
    const patch = edits.get(givenId(row, index));
    return patch && row !== null && typeof row === "object" ? { ...row, ...patch } : row;
  });
}

/** Next editable cell in reading order (`wrap`, Tab) or along an axis (arrows); skips locked cells. */
export function tableNeighbour(rowIds: readonly string[], editableCols: readonly string[], canEdit: (rowIndex: number, columnId: string) => boolean, from: TableActiveCell, dRow: number, dCol: number, wrap = false): TableActiveCell | null {
  let r = rowIds.indexOf(from.row), c = editableCols.indexOf(from.col);
  for (let guard = 0; guard < rowIds.length * Math.max(editableCols.length, 1) + 1; guard += 1) {
    c += dCol; r += dRow;
    if (wrap && c >= editableCols.length) { c = 0; r += 1; }
    if (wrap && c < 0) { c = editableCols.length - 1; r -= 1; }
    if (r < 0 || r >= rowIds.length || c < 0 || c >= editableCols.length) return null;
    if (canEdit(r, editableCols[c])) return { row: rowIds[r], col: editableCols[c] };
  }
  return null;
}

const CELL_ARROWS: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

/** What a key on a focused editable cell does: move to a neighbour, or start editing (typing or Backspace seed it). */
export function tableCellKey(event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }, type: TableCellEditorType): { move: [number, number] } | { edit: true; initial?: string } | null {
  if (CELL_ARROWS[event.key]) return { move: CELL_ARROWS[event.key] };
  if (event.key === "Enter" || event.key === "F2") return { edit: true };
  if ((event.key === "Backspace" || event.key === "Delete") && (type === "text" || type === "number")) return { edit: true, initial: "" };
  if (tableIsPrintable(event) && (type === "text" || type === "number")) return { edit: true, initial: event.key };
  return null;
}

/** A number editor's text that is not a number (commas allowed). */
export const tableNotANumber = (value: string) => value.trim() !== "" && !Number.isFinite(Number(value.replace(/,/g, "")));

/** The value a text or number edit saves: a number without its commas. */
export const tableCommittedText = (type: TableCellEditorType, text: string) => (type === "number" ? text.replace(/,/g, "").trim() : text);

/** A select editor's options that match the search, by their text label or their value. */
export function tableSelectMatches<O extends { value: string; label: unknown }>(options: O[], query: string) {
  const needle = query.trim().toLowerCase();
  return options.filter((option) => tableTextOf(option.label).toLowerCase().includes(needle) || option.value.toLowerCase().includes(needle));
}

/**
 * How a select editor draws each option, as its cell will: a value with its own layer (`cells`) as that layer; a Badge
 * with the colour and icon the column's cells give that value; a person with their avatar (initials without a photo); a
 * square photo; else plain text.
 */
export function tableSelectOptionLook(option: { value: string; label: unknown; photoSrc?: string }, content: TableCellContent | undefined, pictured: boolean, looks: TableValueLooks | undefined) {
  const look = looks?.get(option.value);
  if (content === "badge") return { kind: "badge", badgeTheme: look?.badge?.theme as string | undefined } as const;
  if (!pictured) return { kind: "plain" } as const;
  const square = content === "photo";
  const photoSrc = option.photoSrc ?? look?.photo;
  const theme = square ? "photo-small" : "avatar-small";
  return photoSrc ? { kind: "photo", theme, photoSrc } as const : { kind: "initials", theme, square, initials: tableInitials(tableTextOf(option.label) || option.value) } as const;
}

/** Whether a select editor's options carry pictures (an avatar or photo column, or an option with a photo). */
export const tableSelectPictured = (content: TableCellContent | undefined, options: Array<{ photoSrc?: string }>) => content === "avatar" || content === "photo" || options.some((option) => option.photoSrc);

/** What a key in a select editor's list does: leave (Escape), pick the top match (Enter in the search), move on (Tab). */
export function tableSelectKey(event: { key: string; shiftKey: boolean }, inSearch: boolean): { kind: "leave" } | { kind: "pick" } | { kind: "move"; direction: 1 | -1 } | null {
  if (event.key === "Escape") return { kind: "leave" };
  if (event.key === "Enter" && inSearch) return { kind: "pick" };
  if (event.key === "Tab") return { kind: "move", direction: event.shiftKey ? -1 : 1 };
  return null;
}

/** A tags editor's list: the suggestions not picked yet that match the text, and whether the text makes a new tag. */
export function tableTagsList(allSuggestions: string[], tags: string[], text: string, isTags: boolean) {
  const needle = text.trim().toLowerCase();
  return {
    needle,
    suggestions: allSuggestions.filter((item) => !tags.includes(item) && item.toLowerCase().includes(needle)),
    canCreate: isTags && needle !== "" && !tags.some((tag) => tag.toLowerCase() === needle) && !allSuggestions.some((item) => item.toLowerCase() === needle),
  };
}

/**
 * What a key in a text, number or tags editor does: leave keeping the text (Escape), save and move on (Tab), go down
 * into the tag list (↓), a new line (Shift+Enter in a multiline text, the browser's own), add the typed tag or save
 * (Enter), remove the last tag (Backspace in an empty tags input).
 */
export function tableEditorKey(event: { key: string; shiftKey: boolean }, state: { type: TableCellEditorType; multiline: boolean; text: string; needle: string; tags: number; listed: boolean }):
  { kind: "leave" } | { kind: "move"; direction: 1 | -1 } | { kind: "list" } | { kind: "newline" } | { kind: "add-tag" } | { kind: "save" } | { kind: "drop-tag" } | null {
  if (event.key === "Escape") return { kind: "leave" };
  if (event.key === "Tab") return { kind: "move", direction: event.shiftKey ? -1 : 1 };
  if (state.type === "tags" && event.key === "ArrowDown" && state.listed) return { kind: "list" };
  if (event.key === "Enter") {
    if (state.type === "text" && event.shiftKey && state.multiline) return { kind: "newline" };
    if (state.type === "tags" && state.needle) return { kind: "add-tag" };
    return { kind: "save" };
  }
  if (state.type === "tags" && event.key === "Backspace" && !state.text && state.tags) return { kind: "drop-tag" };
  return null;
}

/* ── the bulk-action bar ─────────────────────────────────────────────────────────────────────────────────────────── */

/** Consecutive actions that share a group, in order. */
export function tableGroupActions<A extends { id: string; group?: string }>(actions: A[]) {
  const groups: { key: string; label?: string; actions: A[] }[] = [];
  actions.forEach((action) => {
    const last = groups[groups.length - 1];
    if (last && last.label === action.group) last.actions.push(action);
    else groups.push({ key: action.id, label: action.group, actions: [action] });
  });
  return groups;
}

/** The More menu's entries for the actions that do not fit: their groups apart by separators. */
export function tableBulkMenuItems<A extends { id: string; group?: string; label: string; icon: unknown; disabled?: boolean; onClick: () => void }>(overflow: A[]) {
  return tableGroupActions(overflow).flatMap((group, index) => [
    ...(index ? [{ type: "separator" as const, id: `${group.key}-separator` }] : []),
    ...group.actions.map((action) => ({ id: action.id, label: action.label, icon: action.icon as A["icon"], disabled: action.disabled, onSelect: action.onClick })),
  ]);
}

/** How many actions fit in the dock's width, from a render that shows every action (one line, see table.css). */
export function tableFittingActions(dock: HTMLElement, bar: HTMLElement) {
  const items = Array.from(bar.querySelectorAll<HTMLElement>("[data-bulk-action]"));
  const lead = bar.querySelector<HTMLElement>("[data-bulk-lead]");
  if (!items.length || !lead) return items.length;
  const left = bar.getBoundingClientRect().left;
  const right = (element: HTMLElement) => element.getBoundingClientRect().right - left;
  const padding = Number.parseFloat(getComputedStyle(bar).paddingRight) || 0;
  const gap = Number.parseFloat(getComputedStyle(bar.firstElementChild as HTMLElement).columnGap) || 0;
  const available = dock.clientWidth;
  if (right(items[items.length - 1]) + padding <= available) return items.length;
  const more = items[0].getBoundingClientRect().width;
  for (let shown = items.length - 1; shown > 0; shown -= 1) {
    if (right(items[shown - 1]) + gap + more + padding <= available) return shown;
  }
  return 0;
}

/**
 * Watches what decides how many bulk actions fit: the dock's width, and the size of Clear selection (always there and
 * sized like every action: density and size tokens). Calls `changed` when either moves; returns the disconnect.
 */
export function tableWatchBulkRoom(dock: HTMLElement, changed: () => void): () => void {
  const clear = dock.querySelector<HTMLElement>("[data-bulk-clear]");
  if (!clear) return () => undefined;
  const sizes = () => `${dock.clientWidth}:${clear.offsetWidth}`;
  let last = sizes();
  const observer = new ResizeObserver(() => {
    const next = sizes();
    if (next === last) return;
    last = next;
    changed();
  });
  observer.observe(dock);
  // border-box: density changes the button's padding, not its content box (the icon).
  observer.observe(clear, { box: "border-box" });
  return () => observer.disconnect();
}

/* ── focus and placement (DOM) ───────────────────────────────────────────────────────────────────────────────────── */

/** Focuses a cell of the table; `quiet` hides its focus ring until the user navigates on (focus back after an edit). */
export function tableFocusCell(root: HTMLElement | null | undefined, cell: TableActiveCell, quiet = false) {
  const target = root?.querySelector<HTMLElement>(`[data-cell="${CSS.escape(`${cell.row}::${cell.col}`)}"]`);
  if (!target) return;
  if (quiet) target.dataset.quiet = "true"; else delete target.dataset.quiet;
  target.focus();
}

/** The Select all rows checkbox. */
export const tableSelectAllInput = (root: HTMLElement | null | undefined) => root?.querySelector<HTMLInputElement>("thead input[type=checkbox]") ?? null;

/** The editors' floating layer (portalled out of the scroll box). */
export const TABLE_EDITOR_LAYER = ".zen-table-editor__layer";

/** The first option of an editor's list (↓ from a tags input goes there). */
export const tableEditorFirstOption = () => document.querySelector<HTMLElement>(`${TABLE_EDITOR_LAYER} .zen-popover__item:not(:disabled)`);

/** Whether a node is in an editor's floating layer (its list, its calendar). */
export const tableInEditorLayer = (node: Node) => Boolean(document.querySelector(TABLE_EDITOR_LAYER)?.contains(node));

/** The day a date editor's calendar focuses once open (APG Date Picker Dialog): the picked day, else today, else the first day. */
export function tableCalendarDay() {
  const grid = document.querySelector(`${TABLE_EDITOR_LAYER} .zen-date-picker__panels`);
  return grid?.querySelector<HTMLElement>(".zen-date-picker__day[data-state='single-selected']:not(:disabled)")
    ?? grid?.querySelector<HTMLElement>(".zen-date-picker__day[aria-current='date']:not(:disabled)")
    ?? grid?.querySelector<HTMLElement>(".zen-date-picker__day:not(:disabled):not(.is-blank)");
}

/** Rect of an element in the editor layer's px (the viewport's, unless the layer sits in a scaled frame: layer-space.ts). */
export function tableLayerRect(element: HTMLElement, portal: HTMLElement | null | undefined) {
  const box = element.getBoundingClientRect();
  const space = fixedLayerSpace(portal);
  const x = (value: number) => (value - space.left) / space.scale;
  const y = (value: number) => (value - space.top) / space.scale;
  return { top: y(box.top), left: x(box.left), bottom: y(box.bottom), right: x(box.right) };
}

/** Grows a multiline text editor to show its whole value. */
export function tableAutosize(element: Element | null | undefined) {
  if (element instanceof HTMLTextAreaElement) { element.style.height = "auto"; element.style.height = `${element.scrollHeight}px`; }
}
