import { defineComponent, h, onMounted, shallowRef, useId, watch, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  tableAriaSort, tableCellItems, tableCellKey, tableCellModel, tableCellVisual, tableDayText, tableDefaultRowId, tableEditedRows, tableEditedValue, tableEditorOf,
  tableFixedWidth, tableFocusCell, tableLayerOf, tableNeighbour, tableNextSort, tableOwnsClick, tableProgressValue, tableRowIgnoresClick, tableSelectAllInput,
  tableSelection, tableSortedAs, tableSortIcon, tableTrendOf, tableValueLooks, typographyStyles,
  type TableActiveCell, type TableSort,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { slotContent } from "../../_shared/slots";
import { Avatar } from "../Avatar/Avatar";
import { Badge } from "../Badge/Badge";
import { Button } from "../Button/Button";
import { Checkbox } from "../Checkbox/Checkbox";
import { DockIcon } from "../DockIcon/DockIcon";
import { Icon } from "../Icon/Icon";
import { ProgressBar } from "../Progress/Progress";
import { useZenLocale } from "../Provider/Provider";
import { Tag } from "../Tag/Tag";
import { ToggleButton } from "../Toggle/Toggle";
import { VisuallyHidden } from "../VisuallyHidden/VisuallyHidden";
import { TableActions, TableBadges, TableMedia, TableTags, TableText, trendBadge } from "./cells";
import { flatIconButton, TableBulkBar } from "./TableBulkBar";
import { TableCellEditorView } from "./TableCellEditor";
import type { TableBulkAction, TableCellEditor, TableColumn, TableRowAction } from "./types";

export { tableEditorTypeFor, type TableAlign, type TableCellContent, type TableCellEditorType, type TableSort, type TableSortDirection, type TableTrendDirection } from "@zen-ds/core";
export { type TableBulkAction, type TableCellEditor, type TableColumn, type TableRowAction } from "./types";
export { TableActions, TableBadges, TableMedia, TableTags, TableText, TableTrend } from "./cells";

// Rows are the app's own type: the Table reads them only through its columns, editors and getRowId.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
type Column = TableColumn<Row>;
type Editor = TableCellEditor<Row>;
type ActiveCell = TableActiveCell;

/** A column's `actions` drawn as Figma's Actions-Cell: Button/Icon-Flat Medium Primary in a row at the cell's end, each
 *  named with its row (React: RowActions). */
function rowActions(actions: TableRowAction<Row>[], row: Row, index: number, rowAction: (action: string, row: number) => string) {
  return h(TableActions, null, () => actions.map((action) => flatIconButton({
    key: action.id, level: action.level, size: action.size, "aria-label": rowAction(action.label, index + 1), tooltip: action.label,
    onClick: action.onClick ? () => action.onClick?.(row, index) : undefined,
  }, action.icon)));
}

/** A media cell's visual (Figma Avatar / Photo / Basic-Icon / Dock-Icon cell), sized and themed by tableCellVisual. */
function cellVisual(content: "avatar" | "photo" | "icon" | "dock-icon", captioned: boolean, media: string, label: string, lead: boolean) {
  const visual = tableCellVisual(content, captioned, media, label, lead);
  if (visual.kind === "icon") return h(Icon, { name: visual.name, size: visual.size, decorative: true });
  if (visual.kind === "dock-icon") return h(DockIcon, { icon: visual.icon, size: visual.size, theme: "neutral", background: "subtle" });
  const initials = visual.initials;
  return h(Avatar, { size: visual.size, shape: visual.shape, background: visual.background, alt: "", theme: visual.theme, src: visual.src }, initials ? () => initials : undefined);
}

/**
 * A column's cell from its row: its own `cell`, else its `cells` layer for the value, else its `content` drawn from the
 * row's fields (React: cellOf). A date column shows its ISO days in the locale's short form (`dayLocale`).
 */
function cellOf(column: Column, row: Row, index: number, rowAction: (action: string, row: number) => string, dayLocale: string | null, lead: boolean): VNodeChild {
  if (column.cell) return column.cell(row, index);
  const { value, label, caption, media, bold, name, content } = tableCellModel(column, row, index);
  const layer = tableLayerOf(column.cells, value);
  if (layer !== undefined) return layer;
  switch (content) {
    case "avatar":
    case "photo":
    case "icon":
    case "dock-icon":
      return h(TableMedia, { caption, bold }, { media: () => cellVisual(content, Boolean(caption), media, label, lead), default: () => label });
    case "badge":
    case "tag": {
      const items = tableCellItems(value);
      return content === "badge"
        ? h(TableBadges, null, () => items.map((item) => h(Badge, { key: item, size: "medium", theme: "neutral", background: "subtle", leadingIcon: false }, () => item)))
        : h(TableTags, null, () => items.map((item) => h(Tag, { key: item }, () => item)));
    }
    case "trend":
      return label ? trendBadge(tableTrendOf(label), () => label) : null;
    case "progress":
      return h(ProgressBar, { value: tableProgressValue(value), label: true, "aria-label": name });
    case "checkbox":
      return h(Checkbox, { defaultChecked: value === true, "aria-label": name });
    case "toggle":
      // Figma Control-Cell Type=Toggle (1603:14284): Toggle-Button Size=Medium (36 × 20, the default size).
      return h(ToggleButton, { defaultChecked: value === true, "aria-label": name });
    case "actions":
      return column.actions?.length ? rowActions(column.actions, row, index, rowAction) : null;
    default:
      return label ? h(TableText, { caption, bold }, () => (dayLocale ? tableDayText(label, dayLocale) : label)) : null;
  }
}

/**
 * Figma Table (page 1595:2631), React: Table. Primitives/Table/Header (Table/Header/Size) over Primitives/Table/Data-Row
 * of Table/Cell/Default (Table/Cell/Size; padding Small × Medium; gap XSmall; 1px bottom Border/Neutral/Pale). Rows are
 * FIXED at Table/Cell/Size: each body cell holds one line in its Content layer, long text ends in an ellipsis.
 *
 * `columns` and `rows` are data; a column draws its `cell` function, its `cells` layer for a value, or its `content` from
 * the row's fields. A sortable header emits `sortChange` and `update:sort` (`v-model:sort`) with the next sort.
 * `selectable` adds Figma's checkbox column: `selected-ids` (`v-model:selected-ids`) or `default-selected-ids`; emits
 * `selectionChange` and `update:selectedIds`. `bulk-actions` bring up the Popover/Bulk-Action bar while rows are
 * selected (actions that do not fit move into a More menu). `editable` (or a column's `edit`) edits cells in place:
 * one press, Enter or typing starts it; the Table keeps the edit, or hands it to `@cell-commit`. `@row-click` makes rows
 * open something (Enter or Space too); `current-row-id` marks the open one. `caption` and `empty` take text or a slot.
 * `aria-label`, `aria-labelledby` and `aria-describedby` name the `<table>`; other attributes go to the scroll box.
 */
export const Table = defineComponent({
  name: "Table",
  inheritAttrs: false,
  props: {
    columns: { type: Array as PropType<Column[]>, required: true },
    /** The items, one row each. */
    rows: { type: Array as PropType<Row[]> },
    /** A stable, unique id per row (selection, editing, keys). Default: the row's `id` field, else its position. */
    getRowId: { type: Function as PropType<(row: Row) => string> },
    /** Visible caption above the table (text, or the `caption` slot). */
    caption: { type: [String, Number] },
    /** Figma Type=Checkbox header + a checkbox cell per row. */
    selectable: { type: Boolean, default: false },
    /** The selected rows (controlled, with `v-model:selected-ids`); without it the Table keeps the selection itself. */
    selectedIds: { type: Array as PropType<string[]>, default: undefined },
    /** The rows selected at first when the selection is not controlled. */
    defaultSelectedIds: { type: Array as PropType<string[]> },
    /** Figma Table/Cell/Default State=Edit on every cell that shows a row's value. */
    editable: { type: Boolean, default: false },
    /** An edit made through a shorthand `edit` or `editable`; without it the Table applies the edit to the row it draws. */
    onCellCommit: { type: Function as PropType<(row: Row, columnId: string, value: string | string[]) => void> },
    /** Actions for the selected rows (Figma Popover/Bulk-Action); a function receives the selected ids. */
    bulkActions: { type: [Array, Function] as PropType<TableBulkAction[] | ((selectedIds: string[]) => TableBulkAction[])> },
    sort: { type: Object as PropType<TableSort | null>, default: undefined },
    /** Rendered in a full-width row when `rows` is empty (text, or the `empty` slot, e.g. an EmptyState). */
    empty: { type: [String, Number] },
    /** Rows that open something: the whole row is the click target, Enter or Space opens it. */
    onRowClick: { type: Function as PropType<(row: Row) => void> },
    /** The row whose item is open beside the table: aria-current and the Selected fill. */
    currentRowId: { type: String as PropType<string | null>, default: undefined },
  },
  emits: {
    sortChange: (_sort: TableSort | null) => true,
    "update:sort": (_sort: TableSort | null) => true,
    selectionChange: (ids: string[]) => Array.isArray(ids),
    "update:selectedIds": (ids: string[]) => Array.isArray(ids),
  },
  slots: Object as SlotsType<{ caption?: () => VNodeChild; empty?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const locale = useZenLocale();
    // Edits made through a shorthand `edit` / `editable` without @cell-commit: the Table's own copy of the changed fields,
    // by row id, laid over the rows it is given.
    const edits = shallowRef(new Map<string, Record<string, unknown>>());
    // Selection: controlled by selectedIds, else the Table's own (from defaultSelectedIds).
    const ownSelected = shallowRef<string[]>(props.defaultSelectedIds ?? []);
    const selectedIds = () => props.selectedIds ?? ownSelected.value;
    const changeSelection = (ids: string[]) => {
      if (props.selectedIds === undefined) ownSelected.value = ids;
      emit("selectionChange", ids);
      emit("update:selectedIds", ids);
    };
    const root = shallowRef<HTMLDivElement | null>(null);
    const hintId = useId();
    const editing = shallowRef<(ActiveCell & { initial?: string }) | null>(null);
    /* Bulk actions: the bar shows while rows are selected. It leaves with the selection, so when it held the focus (Clear,
       Escape, or an action that clears the selection) Select all rows takes it, where the next selection starts. */
    let bulkFocus = false;
    const focusSelectAll = () => requestAnimationFrame(() => tableSelectAllInput(root.value)?.focus());
    const clearSelection = () => { bulkFocus = false; changeSelection([]); focusSelectAll(); };
    onMounted(() => {
      watch(() => selectedIds().length, (count) => {
        if (count > 0 || !bulkFocus) return;
        bulkFocus = false;
        if (!document.activeElement || document.activeElement === document.body) focusSelectAll();
      }, { flush: "post" });
    });
    /** `quiet`: focus returns to the cell after an edit without the focus ring, until the user navigates on. */
    const focusCell = (cell: ActiveCell, quiet = false) => requestAnimationFrame(() => tableFocusCell(root.value, cell, quiet));

    return () => {
      const t = labels.value;
      const columns = props.columns;
      const given = props.rows ?? [];
      const getRowIdProp = props.getRowId;
      const givenId = (row: Row, index: number) => (getRowIdProp ? getRowIdProp(row) : tableDefaultRowId(row, index));
      const rows = tableEditedRows(given, edits.value, givenId);
      // What each value of a picture or badge column looks like, from the rows as given: the select lists it.
      const looks = new Map(columns.map((column) => [column.id, tableValueLooks(column, given, givenId)]));
      // Without getRowId: each row's `id` field, else its position (one lookup table per render, not a search per row).
      const positions = getRowIdProp ? undefined : new Map(rows.map((row, index) => [row, index]));
      const getRowId = getRowIdProp ?? ((row: Row) => tableDefaultRowId(row, positions?.get(row)));
      /** The edit a shorthand editor commits: to @cell-commit, else into the Table's own copy of the row (numbers stay numbers). */
      const commitShorthand = (row: Row, column: Column, field: string, value: string | string[], also?: Record<string, unknown>) => {
        if (props.onCellCommit) { props.onCellCommit(row, column.id, value); return; }
        const next = tableEditedValue((row as Record<string, unknown>)[field], value);
        const id = getRowId(row);
        const current = edits.value;
        edits.value = new Map(current).set(id, { ...(current.get(id) ?? {}), [field]: next, ...also });
      };
      // Each column's editor: as written, or built from its shorthand type / the Table's `editable` (null: read-only). Its
      // values come from the rows as given and as edited: a value picked away from its last row stays in the list.
      const valueRows = edits.value.size === 0 ? given : [...given, ...rows];
      const editors = new Map(columns.map((column) => [column.id, tableEditorOf<Row, Editor, Column>(column, valueRows, props.editable, commitShorthand, looks.get(column.id)) as Editor | null]));
      const editableCols = columns.filter((column) => editors.get(column.id)).map((column) => column.id);
      const canEdit = (row: Row, column: Column) => { const editor = editors.get(column.id); return Boolean(editor && !editor.disabled?.(row)); };
      const neighbour = (from: ActiveCell, dRow: number, dCol: number, wrap = false) =>
        tableNeighbour(rows.map(getRowId), editableCols, (r, columnId) => canEdit(rows[r], columns.find((col) => col.id === columnId)!), from, dRow, dCol, wrap);
      const onCellKeydown = (event: KeyboardEvent, cell: ActiveCell, column: Column) => {
        if (event.target !== event.currentTarget) return;
        const action = tableCellKey(event, editors.get(column.id)?.type ?? "text");
        if (!action) return;
        event.preventDefault();
        if ("move" in action) { const next = neighbour(cell, ...action.move); if (next) focusCell(next); return; }
        editing.value = action.initial === undefined ? cell : { ...cell, initial: action.initial };
      };
      const current = selectedIds();
      const ids = rows.map(getRowId);
      const selection = tableSelection(ids, current);
      const hasBulk = props.selectable && Boolean(props.bulkActions);
      const sort = props.sort;
      const span = columns.length + (props.selectable ? 1 : 0);
      // Figma FIXED/FILL model: once a column has a fixed width, the others fill and the table scrolls when it runs out of room.
      const fixedColumns = columns.some((column) => tableFixedWidth(column.width));
      const caption = slotContent(slots.caption) ?? (props.caption || undefined);
      const { "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, "aria-describedby": ariaDescribedBy, ...rest } = restAttrs(attrs);
      const active = editing.value;

      const header = (column: Column) => {
        const sorted = tableSortedAs(sort, column.id);
        const label = [
          column.icon ? (typeof column.icon === "string" ? iconPart(undefined, column.icon) : column.icon) : null,
          h("span", { class: `zen-table__label ${typographyStyles["All-Caps/S"]}` }, [column.header]),
          column.sortable ? h(Icon, { name: tableSortIcon(sorted), decorative: true }) : null,
        ];
        return h("th", {
          key: column.id, scope: "col", class: "zen-table__header", style: tableFixedWidth(column.width),
          "data-fill": fixedColumns && !column.width ? "true" : undefined, "data-align": column.align ?? "left", "data-sorted": sorted ? "true" : undefined,
          "aria-sort": tableAriaSort(sorted, column.sortable),
        }, [
          column.sortable
            ? h("button", { type: "button", class: "zen-table__sort", onClick: () => { const next = tableNextSort(sort, column.id); emit("sortChange", next); emit("update:sort", next); } }, label)
            : h("span", { class: "zen-table__head" }, label),
        ]);
      };

      const bodyRow = (row: Row, index: number) => {
        const id = getRowId(row);
        const isSelected = selection.selected.has(id);
        const isCurrent = props.currentRowId != null && id === props.currentRowId;
        const onRowClick = props.onRowClick;
        return h("tr", {
          key: id, class: "zen-table__row", "data-selected": isSelected || isCurrent ? "true" : undefined, "aria-selected": props.selectable ? String(isSelected) : undefined,
          "aria-current": isCurrent ? "true" : undefined, "data-clickable": onRowClick ? "true" : undefined, tabindex: onRowClick ? 0 : undefined,
          // The row opens its item unless the click belongs to a control inside it, ends a text selection, or comes from a
          // teleported layer (a Menu, Popover or Dialog opened from the row).
          onClick: onRowClick ? (event: MouseEvent) => {
            if (tableRowIgnoresClick(event.target as Element, event.currentTarget as Element)) return;
            onRowClick(row);
          } : undefined,
          onKeydown: onRowClick ? (event: KeyboardEvent) => {
            if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
            event.preventDefault();
            onRowClick(row);
          } : undefined,
        }, [
          props.selectable
            ? h("td", { class: "zen-table__cell zen-table__select" }, [h("div", { class: "zen-table__content" }, [
              h(Checkbox, { class: "zen-table__checkbox", checked: isSelected, onCheckedChange: () => changeSelection(selection.toggle(id)) }, { label: () => h(VisuallyHidden, null, () => t.selectRow(index + 1)) }),
            ])])
            : null,
          ...columns.map((column, columnIndex) => {
            const cell = { row: id, col: column.id };
            const editable = canEdit(row, column);
            const isEditing = editable && active?.row === id && active.col === column.id;
            const onOpen = column.onOpen;
            const open = onOpen
              ? h("span", { class: "zen-table__open" }, [h(Button, {
                appearance: "main", level: "tertiary", size: "xs",
                onClick: (event: MouseEvent) => { event.stopPropagation(); onOpen(row); },
              }, () => column.openLabel ?? t.open)])
              : null;
            const editor = editors.get(column.id);
            // Figma Table/Cell/Default › Content: the one-line slot that keeps the row at Table/Cell/Size. A date column
            // shows its ISO days in the locale's short form ("25/10").
            const dayLocale = editor?.type === "date" ? locale.value : null;
            const content = () => h("div", { class: "zen-table__content" }, [cellOf(column, row, index, t.rowAction, dayLocale, columnIndex === 0)]);
            if (!editor) return h("td", { key: column.id, class: "zen-table__cell", "data-align": column.align ?? "left", "data-open": open ? "true" : undefined }, [content(), open]);
            return h("td", {
              key: column.id, class: "zen-table__cell", "data-align": column.align ?? "left", "data-editable": editable ? "true" : "false", "data-editing": isEditing ? "true" : undefined,
              "data-open": open ? "true" : undefined, "data-cell": `${id}::${column.id}`, tabindex: editable && !isEditing ? 0 : undefined, "aria-describedby": editable ? hintId : undefined,
              // One press edits (Notion). It starts on mousedown, not click, so a layout shift caused by the previous cell
              // saving can't swallow the click. The open editor is blurred first so it saves; interactive content inside
              // the cell (e.g. the Open button) keeps its own click.
              onMousedown: editable && !isEditing ? (event: MouseEvent) => {
                if (event.button !== 0 || tableOwnsClick(event.target as Element, event.currentTarget as Element)) return;
                event.preventDefault();
                const focused = document.activeElement as HTMLElement | null;
                if (focused && root.value?.contains(focused)) focused.blur();
                editing.value = cell;
              } : undefined,
              onKeydown: editable && !isEditing ? (event: KeyboardEvent) => onCellKeydown(event, cell, column) : undefined,
              // React's onBlur on the cell is focusout: the editor inside it leaving counts too.
              onFocusout: editable ? (event: FocusEvent) => { delete (event.currentTarget as HTMLElement).dataset.quiet; } : undefined,
            }, isEditing
              // The original content stays (hidden) so the column width and row height never change; the editor overlays the cell.
              ? [
                h("div", { class: "zen-table__content zen-table__cell-ghost", "aria-hidden": "true" }, [cellOf(column, row, index, t.rowAction, dayLocale, columnIndex === 0)]),
                h(TableCellEditorView, {
                  editor, row, initial: active?.initial, align: column.align ?? "left",
                  content: column.cell ? undefined : column.content, looks: looks.get(column.id), cells: column.cell ? undefined : column.cells,
                  onDone: ({ refocus }: { refocus: boolean }) => {
                    if (editing.value?.row === id && editing.value.col === column.id) editing.value = null;
                    if (refocus) focusCell(cell, true);
                  },
                  onMove: (direction: 1 | -1) => { const next = neighbour(cell, 0, direction, true); if (next) focusCell(next); },
                }),
              ]
              : [content(), open]);
          }),
        ]);
      };

      const empty = rows.length === 0 ? slotContent(slots.empty) ?? (props.empty || undefined) : undefined;
      const table = h("div", { ...rest, ref: root, class: ["zen-table", attrs.class], style: attrs.style, "data-fixed-columns": fixedColumns ? "true" : undefined }, [
        editableCols.length ? h(VisuallyHidden, { id: hintId }, () => t.editableCellHint) : null,
        h("table", { class: "zen-table__table", "aria-label": caption ? undefined : ariaLabel, "aria-labelledby": ariaLabelledBy, "aria-describedby": ariaDescribedBy }, [
          // Table titles are Heading/4.
          caption ? h("caption", { class: `zen-table__caption ${typographyStyles["Heading/4"]}` }, [caption]) : null,
          h("colgroup", [
            props.selectable ? h("col", { class: "zen-table__col-select" }) : null,
            ...columns.map((column) => h("col", { key: column.id, style: column.width ? { width: column.width } : undefined })),
          ]),
          h("thead", [h("tr", [
            props.selectable
              ? h("th", { scope: "col", class: "zen-table__header zen-table__select" }, [
                h(Checkbox, { class: "zen-table__checkbox", checked: selection.allChecked, indeterminate: selection.someChecked, onCheckedChange: () => changeSelection(selection.toggleAll()) }, { label: () => h(VisuallyHidden, null, () => t.selectAllRows) }),
              ])
              : null,
            ...columns.map(header),
          ])]),
          h("tbody", [
            empty ? h("tr", [h("td", { class: "zen-table__empty", colspan: span }, [empty])]) : null,
            ...rows.map(bodyRow),
          ]),
        ]),
      ]);
      if (!hasBulk) return table;
      const bulkActions = props.bulkActions;
      return h("div", { class: "zen-table-scope" }, [
        table,
        current.length > 0
          ? h(TableBulkBar, {
            count: current.length, actions: typeof bulkActions === "function" ? bulkActions(current) : bulkActions ?? [], onClear: clearSelection,
            onFocusInside: (inside: boolean) => { bulkFocus = inside; },
          })
          : null,
      ]);
    };
  },
});
