import { defineComponent, h, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { sheetKeysParts, sheetTableCellText, sheetTableRowId, typographyStyles, type SheetTableContent } from "@zen-ds/core";
import { dataAttrs, restAttrs } from "../../_shared/attrs";
import { slotContent } from "../../_shared/slots";
import { TableText } from "../Table/cells";

export { sheetTableContents, type SheetTableContent } from "@zen-ds/core";

/**
 * One column of a SheetTable (Figma Table/Sheet: a Table/Cell/Header over Table/Sheet/Cell instances, page ❖ Table
 * 1595:2631, doc frame 17100:7996). An app keeps columns in a ref, so the header takes text or a VNode (README); `cell`
 * may return any content.
 */
export interface SheetTableColumn<T> {
  id: string;
  /** Figma Table/Cell/Header Label (All-Caps/S, Content/Neutral/Light). */
  header: string | number | VNode;
  /**
   * CSS width, e.g. "18%" or "160px". Give the name and value columns a width and leave the long one (a description,
   * an action) without one so it takes the rest (Figma FILL).
   */
  width?: string;
  /**
   * The cell's content for a row (Figma Table/Sheet/Cell's Content slot): `TableText` for words (bold for the row's
   * name), `SheetCode` for code (a prop, a type, a signature), `SheetKeys` for a shortcut. It wraps; nothing is cut.
   * Without it the column draws its `content` from the row's `field`.
   */
  cell?: (row: T, index: number) => VNodeChild;
  /** What the column's cells draw when there is no `cell` (default `text`): the row's `field` as words (a Text-Cell),
   *  as code (SheetCode) or as a shortcut (SheetKeys, "Shift + Tab / Tab"). */
  content?: SheetTableContent;
  /** The row field the cell draws (default: the column's id). */
  field?: string;
  /** Text content in Body/Base/Bold, for the row's name. */
  bold?: boolean;
}

// Rows are the app's own type: the sheet reads them only through its columns and getRowId.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
type Column = SheetTableColumn<Row>;

/**
 * Figma .Primitives/Table/Sheet/Code (17100:8013), React: SheetCode. A code value in a SheetTable cell — a prop name, a
 * type union, a signature, a default — as the default slot. Body/Code/Regular in Content/Neutral/Strongest; it wraps,
 * never cuts. Only `data-*` attributes reach the root `<code>`.
 */
export const SheetCode = defineComponent({
  name: "SheetCode",
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(_props, { attrs, slots }) {
    return () => h("code", { ...dataAttrs(attrs), class: `zen-sheet-code ${typographyStyles["Body/Code/Regular"]}` }, [slots.default?.()]);
  },
});

/**
 * Figma .Primitives/Table/Sheet/Key (17100:8015), React: SheetKey. One keyboard key (Tab, Shift, →, Esc) as a chip, its
 * name as the default slot — Element-Size/Popular/Base minimum, Spacing/Padding/2XSmall sides, Corner-Radius/2XSmall,
 * Background/Neutral/Pale with a Border/Neutral/Pale ring and a 2px foot, Body/Code/Regular in Content/Neutral/Strongest.
 * Only `data-*` attributes reach the root `<kbd>`.
 */
export const SheetKey = defineComponent({
  name: "SheetKey",
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(_props, { attrs, slots }) {
    return () => h("kbd", { ...dataAttrs(attrs), class: `zen-sheet-key ${typographyStyles["Body/Code/Regular"]}` }, [slots.default?.()]);
  },
});

/**
 * React: SheetKeys. A shortcut written as text — "Shift + Tab / Tab", "G then I" — as SheetKey chips with their
 * separators between them: Spacing/Gap/2XSmall apart, the separators in Body/Small/Regular, Content/Neutral/Light (Figma
 * Table/Sheet Keyboard example). `+` joins keys pressed together, `/` separates alternatives, `then` a sequence. Only
 * `data-*` attributes reach the root `<span>`.
 */
export const SheetKeys = defineComponent({
  name: "SheetKeys",
  inheritAttrs: false,
  props: {
    /** The shortcut: keys joined by " + ", " / " or " then ". */
    value: { type: String, required: true },
  },
  setup(props, { attrs }) {
    return () => h("span", { ...dataAttrs(attrs), class: "zen-sheet-keys" }, sheetKeysParts(props.value).map((part, index) => (part.separator
      ? h("span", { key: index, class: `zen-sheet-keys__separator ${typographyStyles["Body/Small/Regular"]}` }, part.text)
      : h(SheetKey, { key: index }, () => part.text))));
  },
});

/** A column's cell for a row: its `cell`, else the row's `field` drawn as its `content` (React: cellOf). */
function cellOf(column: Column, row: Row, index: number): VNodeChild {
  if (column.cell) return column.cell(row, index);
  const words = sheetTableCellText(column, row);
  if (words === null) return null;
  if (column.content === "code") return h(SheetCode, null, () => words);
  if (column.content === "keys") return h(SheetKeys, { value: words });
  return h(TableText, { bold: column.bold }, () => words);
}

/**
 * Figma Table/Sheet (page ❖ Table, doc frame 17100:7996; cell set Table/Sheet/Cell 17100:8027), React: SheetTable.
 * Reference rows whose text runs long — props and their types, API signatures, keyboard shortcuts, token values. Each row
 * grows with its content from a Table/Cell/Size minimum, aligned to the top, so every line is read; a Table keeps one-line
 * rows and cuts long text. Header: Table/Cell/Header (Table/Header/Size, All-Caps/S, Content/Neutral/Light). Cells:
 * Spacing/Padding/Small × Medium, Table-Cell/Background/Default, a 1px Border/Neutral/Pale rule under every row but the
 * last. Static: no sorting, selection or row clicks — those rows belong in a Table.
 *
 * `columns` and `rows` are data; a column draws its `cell` function, or its `content` from the row's `field`. `caption`
 * and `empty` take text or a slot. `aria-label` (when there is no caption), `aria-labelledby` and `aria-describedby`
 * name the `<table>`; other attributes go to the root, the scroll box.
 */
export const SheetTable = defineComponent({
  name: "SheetTable",
  inheritAttrs: false,
  props: {
    columns: { type: Array as PropType<Column[]>, required: true },
    /** The items, one row each. */
    rows: { type: Array as PropType<readonly Row[]>, required: true },
    /** A stable, unique id per row (keys). Default: the row's `id` field, else its position. */
    getRowId: { type: Function as PropType<(row: Row, index: number) => string> },
    /** Visible caption above the sheet (Heading/4), which also names it: text, or the `caption` slot. */
    caption: { type: [String, Number] },
    /**
     * The narrowest the columns may get, a CSS length (e.g. "680px"): a narrower container scrolls the sheet sideways
     * instead of squeezing its columns into a word per line. Leave it unset for two short columns.
     */
    minWidth: { type: String },
    /** Rendered in a full-width row when `rows` is empty (e.g. "No keyboard shortcuts"): text, or the `empty` slot. */
    empty: { type: [String, Number] },
  },
  slots: Object as SlotsType<{ caption?: () => VNodeChild; empty?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const { "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, "aria-describedby": ariaDescribedBy, ...rest } = restAttrs(attrs);
      const caption = slotContent(slots.caption) ?? (props.caption || undefined);
      const empty = slotContent(slots.empty) ?? (props.empty || undefined);
      const rowId = props.getRowId ?? sheetTableRowId;
      return h("div", { ...rest, class: ["zen-sheet-table", attrs.class], style: attrs.style }, [
        h("table", {
          class: "zen-sheet-table__table",
          style: props.minWidth ? { minWidth: props.minWidth } : undefined,
          "aria-label": caption ? undefined : ariaLabel,
          "aria-labelledby": ariaLabelledBy,
          "aria-describedby": ariaDescribedBy,
        }, [
          // Table titles are Heading/4, as on Table.
          caption ? h("caption", { class: `zen-sheet-table__caption ${typographyStyles["Heading/4"]}` }, [caption]) : null,
          h("colgroup", props.columns.map((column) => h("col", { key: column.id, style: column.width ? { width: column.width } : undefined }))),
          h("thead", [
            h("tr", props.columns.map((column) => h("th", { key: column.id, scope: "col", class: "zen-sheet-table__header" }, [
              h("span", { class: typographyStyles["All-Caps/S"] }, [column.header]),
            ]))),
          ]),
          h("tbody", [
            props.rows.length === 0 && empty ? h("tr", { class: "zen-sheet-table__row" }, [h("td", { class: "zen-sheet-table__cell", colspan: props.columns.length }, [empty])]) : null,
            ...props.rows.map((row, index) => h("tr", { key: rowId(row, index), class: "zen-sheet-table__row" }, props.columns.map((column) => (
              h("td", { key: column.id, class: "zen-sheet-table__cell" }, [h("div", { class: "zen-sheet-table__content" }, [cellOf(column, row, index)])])
            )))),
          ]),
        ]),
      ]);
    };
  },
});
