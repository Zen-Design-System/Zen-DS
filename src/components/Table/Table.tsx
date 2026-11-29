import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactElement, type ReactNode, type Ref, type RefObject } from "react";
import { usePortalContainer, ZenPortal } from "../Portal";
import { Avatar } from "../Avatar";
import { Badge, type BadgeTheme } from "../Badge";
import { Button, IconButton, type ButtonLevel, type ButtonSize } from "../Button";
import { Checkbox } from "../Checkbox";
import { DatePicker, DatePickerSheet } from "../DatePicker";
import { DockIcon } from "../DockIcon";
import { Menu, type MenuEntry } from "../Menu";
import { Popover, PopoverBulkAction, PopoverBulkActionDivider, PopoverBulkActionGroup, type PopoverItemData } from "../Popover";
import { ProgressBar } from "../Progress";
import { Tag } from "../Tag";
import { ToggleButton } from "../Toggle";
import { Icon, type IconName } from "../Icon";
import { VisuallyHidden } from "../VisuallyHidden";
import { renderIcon } from "../_shared/icon";
import { nestedSegment, useNested, type Nest, type NestedOverrides } from "../_shared/nested";
import { useZenLabels, useZenLocale } from "../_shared/zen-context";
import { usePhoneSheet } from "../_shared/phone-sheet";
import { dayOf, dayText, isoOf } from "./tableDates";
import {
  tableAriaSort, tableAutosize, tableBulkMenuItems, tableCalendarDay, tableCellItems, tableCellKey, tableCellModel, tableCellVisual, tableCommittedText, tableDefaultRowId,
  tableEditedRows, tableEditedValue, tableEditorFirstOption, tableEditorKey, tableEditorOf, tableFittingActions, tableFixedWidth, tableFocusCell, tableGroupActions,
  tableInEditorLayer, tableLayerOf, tableLayerRect, tableNeighbour, tableNextSort, tableNotANumber, tableOwnsClick, tableProgressValue, tableRowIgnoresClick,
  tableSelectAllInput, tableSelection, tableSelectKey, tableSelectMatches, tableSelectOptionLook, tableSelectPictured, tableSortedAs, tableSortIcon, tableTagsList,
  tableTextOf, tableTrendLook, tableTrendOf, tableValueLooks, tableWatchBulkRoom,
  type TableActiveCell, type TableAlign, type TableCellContent, type TableCellEditorType, type TableSort, type TableTrendDirection, type TableValueLooks,
} from "./model";
import { typographyStyles } from "../../tokens/typography.generated";
import "./table.css";
import "../Motion/motion.css";
import "../Icon/core";
import { dataAttributes } from "../_shared/data-attributes";

// Sorting, selection, the editors' choice and keys, how cells read their rows: model.ts (the web core, shared with Vue).
export { tableEditorTypeFor, type TableAlign, type TableCellContent, type TableCellEditorType, type TableSort, type TableSortDirection, type TableTrendDirection } from "./model";

/**
 * One button of a column's Figma Actions-Cell (`content: "actions"`): a Button/Icon-Flat (IconButton, flat appearance)
 * for every row, the row's nested layer `Row[<id>]/<column>/Button` (`[i]` when there are several).
 */
export interface TableRowAction<T> {
  id: string;
  /** Figma Leading-Icon-Src: an icon name or an icon element. */
  icon: IconName | ReactElement;
  /** The button's accessible name and tooltip ("Edit", "Delete", "More actions"); the row's first column is added for screen readers. */
  label: string;
  /** Figma Size (default `md`, Medium). */
  size?: ButtonSize;
  /** Figma Level (default `primary`). */
  level?: ButtonLevel;
  /** Runs with the row and its index. */
  onClick?: (row: T, index: number) => void;
}

export interface TableColumn<T> {
  id: string;
  /** Figma Table/Cell/Header Label (All-Caps/S, Content/Neutral/Light). */
  header: ReactNode;
  /** Figma Align: numbers, amounts and actions align right. */
  align?: TableAlign;
  /**
   * CSS width, e.g. "120px" or "40%". A fixed length is the column's fixed width, like a Figma FIXED cell: a narrow
   * container scrolls the table sideways instead of squeezing the column and wrapping its values. A percentage stays
   * a share of the table. Leave the main column (name, title) without a width so it fills the rest (Figma FILL).
   */
  width?: string;
  /** Figma Type=Sort: the header becomes a sort button (chevron-selector-vertical). */
  sortable?: boolean;
  /** Figma Icon: a 12px leading icon before the header label — an icon name or an icon element. */
  icon?: IconName | ReactElement;
  /** Cell content for a row; use the Table* cell primitives or any component. Without it the column draws its
   *  `content` from the row's fields. */
  cell?: (row: T, index: number) => ReactNode;
  /** Figma Content of the column's cells when there is no `cell` (default `text`): the row's `field` as a Text cell, an
   *  Avatar or Photo (picture from `mediaField`, else initials), an Icon or Dock Icon (icon name from `mediaField`), Badges
   *  or Tags (a string or a list of strings), a Trend (the sign of the value: up, down, flat), a Progress bar (0–100), or
   *  a Checkbox or Toggle (on when the value is true), or the column's `actions` as icon buttons (Figma Actions-Cell). */
  content?: TableCellContent;
  /** Figma Actions-Cell's buttons when `content` is `actions`, the same for every row (a row's own icon or level: `overrides`). */
  actions?: TableRowAction<T>[];
  /** The row field the cell draws (default: the column's id). */
  field?: string;
  /** Figma Subtext: a second line under the label, from this row field (text, avatar, photo, icon and dock-icon cells). */
  captionField?: string;
  /** The picture (avatar, photo) or the icon name (icon, dock-icon) of each row, from this row field. */
  mediaField?: string;
  /** Figma Bold: the label in Body/Base/Bold (text, avatar, photo, icon and dock-icon cells). */
  bold?: boolean;
  /** Makes the column's cells editable in place (Figma Table/Cell/Default State=Edit · Editabled-Cell): a full editor
   *  (`value`, `onCommit`…), or only its type (`"text"`, `"number"`, `"select"`, `"tags"`; `true` is text) — the Table
   *  then reads and writes the row's `field` itself (select lists the column's values, tags suggest them) and keeps the
   *  edit, or hands it to the Table's `onCellCommit`. */
  edit?: TableCellEditor<T> | TableCellEditorType | true;
  /**
   * Figma Table/Cell/Default › Content slot by value: the layer a cell holds for each value of the row's `field`, such as
   * an instance of the project's own Status component whose variant is that value (Figma's cells hold one instance per
   * value in their Content slot). A cell whose value has no entry draws by `content`. The column's select lists these
   * values first (`editable` makes it a select) and draws each option with its layer; a pick shows the new value's layer.
   * One value per cell; a column's `cell` function wins.
   */
  cells?: Record<string, ReactNode>;
  /** Figma Open-Button: an XSmall Tertiary "Open" button on the right of the cell while its row is hovered. */
  onOpen?: (row: T) => void;
  /** Label of the Open button (default: the locale's "Open"). */
  openLabel?: ReactNode;
}

type TableEditorBase<T> = {
  placeholder?: string;
  /** Return an error message to keep the cell in Edit and flag it; commit is blocked until it passes. */
  validate?: (value: string, row: T) => string | undefined | null;
  /** Row-level lock (e.g. archived rows). */
  disabled?: (row: T) => boolean;
  "aria-label"?: string;
};
/** In-place editor for a column: text / number (input), select (Popover list) or tags (Editabled-Cell Data=Yes). */
export type TableCellEditor<T> =
  | (TableEditorBase<T> & { type?: "text" | "number"; value: (row: T) => string; onCommit: (row: T, value: string) => void;
      /** Text only: Shift+Enter inserts a line break (Enter still saves). */
      multiline?: boolean })
  | (TableEditorBase<T> & { type: "select"; value: (row: T) => string;
      /** `photoSrc`: the option's picture (a person's photo), drawn as Popover/Item Avatar-Small. A shorthand select on an
       *  avatar or photo column takes each value's picture from its rows' `mediaField`. */
      options: Array<{ value: string; label: ReactNode; photoSrc?: string }>; onCommit: (row: T, value: string) => void })
  | (Omit<TableEditorBase<T>, "validate"> & { type: "tags"; value: (row: T) => string[]; onCommit: (row: T, value: string[]) => void; suggestions?: string[] })
  /** A day: a DatePicker under the cell (a DatePickerSheet on a phone); `value` and the commit are ISO days ("2026-10-25"). */
  | (Omit<TableEditorBase<T>, "validate"> & { type: "date"; value: (row: T) => string; onCommit: (row: T, value: string) => void });

/** One action of a Table's bulk-action bar (`bulkActions`). */
export interface TableBulkAction {
  /** Stable id: the React key and the More menu item's id. */
  id: string;
  /** Icon name or element: the icon-only button in the bar, the item's icon in the More menu. */
  icon: IconName | ReactElement;
  /** The action and how many rows it touches ("Archive 3 projects"): the button's aria-label and tooltip, the menu item's text. */
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Names a group (e.g. "Payment"): consecutive actions of one group sit together, a divider separates groups. */
  group?: string;
}

/**
 * Standard HTML attributes (`id`, `data-*`, `style`…) go to the root element; `aria-labelledby` and
 * `aria-describedby` name and describe the `<table>` itself, like `aria-label`.
 */
export interface TableProps<T> extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** The root element (the scroll box around the `<table>`). */
  ref?: Ref<HTMLDivElement>;
  columns: TableColumn<T>[];
  /** The items, one row each. */
  rows?: T[];
  /** @deprecated Use rows (same meaning). */
  data?: T[];
  /** A stable, unique id per row (selection, editing, React keys). Default: the row's `id` field, else its position —
   * pass it when rows have no `id`, or selection and edits stay on the position when rows are sorted or filtered. */
  getRowId?: (row: T) => string;
  /** Names the table (required for screen readers when there is no visible caption). */
  "aria-label"?: string;
  /** Visible caption above the table. */
  caption?: ReactNode;
  /** Figma Type=Checkbox header + a checkbox cell per row. */
  selectable?: boolean;
  /** The selected rows (controlled, with `onSelectionChange`); without it the Table keeps the selection itself. */
  selectedIds?: string[];
  /** The rows selected at first when the selection is not controlled. */
  defaultSelectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  /**
   * Figma Table/Cell/Default State=Edit on every cell that shows a row's value: each column without its own `edit`
   * (and without `cell`, checkbox or toggle content) edits in place by its content — text or number by the value, a
   * list of the column's values for badges, tags for lists. The Table keeps the edits, or hands them to `onCellCommit`.
   */
  editable?: boolean;
  /** An edit made through a shorthand `edit` or `editable`: the row, the column id and the new value (a tags list for
   *  tags). Without it the Table applies the edit to the row it draws. */
  onCellCommit?: (row: T, columnId: string, value: string | string[]) => void;
  /**
   * Actions for the selected rows (Figma Popover/Bulk-Action). With `selectable`, checking a row brings up the bar under
   * the table — held at the bottom of the window while a long table scrolls past — with Clear selection, the count and
   * these actions as icon-only Button/Icon-Flat Medium (at most 5; a divider between groups). Actions that don't fit the
   * table's width (a phone) move, from the end, into a More button whose menu lists them with their labels. A function
   * receives the selected ids. Escape in the bar clears the selection; when the bar leaves with the focus in it, Select
   * all rows takes the focus. The bar sits outside the scroll box, so the table renders inside a `.zen-table-scope`
   * wrapper; `ref`, `className` and the HTML attributes stay on the scroll box.
   */
  bulkActions?: TableBulkAction[] | ((selectedIds: string[]) => TableBulkAction[]);
  sort?: TableSort | null;
  onSortChange?: (sort: TableSort | null) => void;
  /** Rendered in a full-width row when `rows` is empty (e.g. an EmptyState). */
  empty?: ReactNode;
  /**
   * Rows that open something (a detail page, a Side Panel, a dialog): the whole row is the click target, keyboard focus
   * reaches each row and Enter or Space opens it; buttons, links, checkboxes and fields inside the row keep their own
   * clicks. For read-only rows — an editable table opens a row with its column's `onOpen` button instead.
   */
  onRowClick?: (row: T) => void;
  /**
   * The row whose item is open beside the table, in a docked Side Panel or a detail pane: `aria-current="true"` and the
   * Selected fill (Figma Table/Cell State=Selected), apart from the checkbox selection.
   */
  currentRowId?: string | null;
  className?: string;
  /**
   * Figma instance overrides: props of the Zen components the table draws in its cells, row by row, by layer —
   * `{ "Row[alex]/status/Badge": { theme: "red" } }` (the row's id, the column's id, the layer), `Row[alex]/Checkbox`,
   * `Header/Checkbox`. Written by Zen Studio; app code changes the rows or the column instead.
   */
  overrides?: NestedOverrides;
}

type ActiveCell = TableActiveCell;

/** Floating layer for the editor's Popover and error bubble, portalled (ZenPortal: <body> or the theme scope) so the table's scroll box
 * (overflow: auto) cannot clip it; the Popover still anchors to the cell through useAnchoredPosition. */
function EditorLayer({ children }: { children: ReactNode }) {
  if (typeof document === "undefined") return null;
  // mousedown inside the layer must not blur the cell input (that would commit before a suggestion is picked).
  return <ZenPortal><div className="zen-table-editor__layer" onMouseDown={(event) => event.preventDefault()}>{children}</div></ZenPortal>;
}

/** Rect of the editing cell in the editor layer's px (the viewport's, unless the layer sits in a scaled frame:
 * layer-space.ts), kept in sync on scroll and resize (for the fixed error bubble). */
function useRect(ref: RefObject<HTMLElement | null>, active: boolean) {
  const [rect, setRect] = useState<{ top: number; left: number; bottom: number; right: number } | null>(null);
  const portal = usePortalContainer();
  useLayoutEffect(() => {
    if (!active) { setRect(null); return undefined; }
    const update = () => {
      if (!ref.current) return;
      setRect(tableLayerRect(ref.current, portal));
    };
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => { window.removeEventListener("scroll", update, true); window.removeEventListener("resize", update); };
  }, [ref, active, portal]);
  return rect;
}

/** How an edit ended: `refocus` returns focus to the cell (keyboard); a click elsewhere leaves focus where it landed. */
type EditEnd = { refocus: boolean };

/** The State=Edit field (Neutral/Pale fill, 2px Focus/Neutral/Solid underline) that overlays the cell. Interaction
 * follows Notion's database cells: one click edits, text grows to show long values, Enter saves (Shift+Enter adds a
 * line), Escape leaves and keeps what was typed, select/tags open a searchable list at once, Enter picks the top
 * match or creates the typed tag. */
function TableCellEditorView<T>({ editor, row, initial, align, content, looks, cells, onDone, onMove }: {
  editor: TableCellEditor<T>;
  row: T;
  /** Seed for a text/number edit started by typing a character (replaces the value) or Backspace (""). */
  initial?: string;
  align: TableAlign;
  /** What the column's cells draw (none for a column with its own `cell`): a select draws its options alike. */
  content?: TableCellContent;
  /** The column's look per value (pictures, badge overrides). */
  looks?: TableValueLooks;
  /** The column's Content-slot layer per value: a select draws each option with it. */
  cells?: Record<string, ReactNode>;
  onDone: (end: EditEnd) => void;
  onMove: (direction: 1 | -1) => void;
}) {
  const t = useZenLabels();
  const locale = useZenLocale();
  const type = editor.type ?? "text";
  const original = type === "tags" ? "" : String((editor.value as (row: T) => string)(row) ?? "");
  const [text, setText] = useState(() => initial ?? original);
  const [tags, setTags] = useState<string[]>(() => (type === "tags" ? [...(editor.value as (row: T) => string[])(row)] : []));
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const errorId = useId();
  const done = useRef(false);
  const rect = useRect(fieldRef, Boolean(error));
  // A date opens Figma's Date-Picker/Mobile sheet on a phone, the calendar popover elsewhere (DateField's rule).
  const phone = usePhoneSheet(fieldRef, open);
  const autosize = () => tableAutosize(inputRef.current);
  // Focus + caret at the end on open; list editors open their Popover after mount (the cell ref must exist first).
  useEffect(() => {
    const input = inputRef.current;
    if (input) { input.focus(); const end = input.value.length; input.setSelectionRange(end, end); autosize(); }
    if (type === "select" || type === "tags" || type === "date") setOpen(true);
  }, [type]);
  // The calendar takes the focus once open (APG Date Picker Dialog): the picked day, else today, else the first day.
  useEffect(() => {
    if (type !== "date" || !open || phone) return undefined;
    const frame = requestAnimationFrame(() => tableCalendarDay()?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [type, open, phone]);

  // Keep the newest tag and the input in view when the chips overflow the cell.
  const tagsRef = useRef<HTMLSpanElement>(null);
  useEffect(() => { const box = tagsRef.current; if (box) box.scrollLeft = box.scrollWidth; }, [tags.length]);
  const finish = (end: EditEnd) => { done.current = true; onDone(end); };
  const check = (value: string) => {
    if (type === "number" && tableNotANumber(value)) return t.enterNumber;
    return type === "tags" || type === "select" ? null : (editor as TableEditorBase<T>).validate?.(value, row) ?? null;
  };
  /** Saves and ends the edit; returns false (and shows the error) when validation fails. */
  const commit = (end: EditEnd, then?: () => void) => {
    if (done.current) return true;
    if (type === "tags") {
      const extra = text.trim() && !tags.includes(text.trim()) ? [text.trim()] : [];
      (editor.onCommit as (row: T, value: string[]) => void)(row, [...tags, ...extra]);
    } else if (type !== "select") {
      const message = check(text);
      if (message) { setError(message); return false; }
      if (text !== original) (editor.onCommit as (row: T, value: string) => void)(row, tableCommittedText(type, text));
    }
    finish(end); then?.();
    return true;
  };
  const revert = (end: EditEnd) => finish(end);

  // ── date: the calendar opens at once; a pick saves the ISO day, Escape or a click outside leaves the cell as it was.
  if (type === "date") {
    const day = dayOf(original);
    const pick = (next: Date | null) => {
      const value = next ? isoOf(next) : "";
      if (value !== original) (editor.onCommit as (row: T, value: string) => void)(row, value);
      finish({ refocus: true });
    };
    const leave = () => { if (!done.current) revert({ refocus: true }); };
    return (
      <div ref={fieldRef} className="zen-table-editor" data-align={align} data-type="date" onMouseDown={(event) => { event.preventDefault(); setOpen(true); }}>
        <span className={`zen-table-editor__value ${typographyStyles["Body/Base/Medium"]}`}>{original ? dayText(original, locale) : editor.placeholder ?? ""}</span>
        <Icon name="icon-calendar-line" decorative />
        <EditorLayer>
          {phone
            ? <DatePickerSheet open={open} title={editor["aria-label"]} value={day} onApply={(next) => pick(next)} onOpenChange={(next) => { if (!next) leave(); }} />
            : <DatePicker open={open} value={day} anchorRef={fieldRef} aria-label={editor["aria-label"]} onValueChange={(next) => pick(next)} onClose={leave} />}
        </EditorLayer>
      </div>
    );
  }

  // ── select: a searchable list opens at once (Notion select); Enter picks the top match.
  if (type === "select") {
    const options = (editor as Extract<TableCellEditor<T>, { type: "select" }>).options;
    const current = original;
    const visible = tableSelectMatches(options, query);
    // Each option draws as its cell will: a person with their avatar (initials without a photo), a square photo, or the
    // Badge with the colour and icon the column's cells give that value.
    const pictured = tableSelectPictured(content, options);
    const items = visible.map((option): PopoverItemData => {
      const item = { id: option.value, label: option.label, selected: option.value === current };
      // A value with its own layer (`cells`, e.g. the project's Status instance) draws as that layer.
      const layer = tableLayerOf(cells, option.value);
      if (layer !== undefined) return { ...item, label: layer };
      const look = tableSelectOptionLook(option, content, pictured, looks);
      if (look.kind === "badge") return { ...item, theme: "badge", badgeTheme: look.badgeTheme as BadgeTheme | undefined };
      if (look.kind === "plain") return item;
      return look.kind === "photo" ? { ...item, theme: look.theme, photoSrc: look.photoSrc }
        : { ...item, theme: look.theme, leading: <Avatar size={look.square ? "2xs" : "sm"} shape={look.square ? "square" : "circle"} theme="neutral" background="subtle" alt="">{look.initials}</Avatar> };
    });
    // The option's Badge as the cell draws it (Medium Subtle, no icon) with the value's overrides on top.
    const badgeLooks = content === "badge"
      ? Object.fromEntries(visible.filter((option) => tableLayerOf(cells, option.value) === undefined).map((option) => [`${nestedSegment("Item", option.value)}/Badge`, { background: "subtle", ...looks?.get(option.value)?.badge }]))
      : undefined;
    const currentLabel = tableLayerOf(cells, current) ?? options.find((option) => option.value === current)?.label ?? current;
    const pick = (value: string) => { if (value !== current) (editor.onCommit as (row: T, value: string) => void)(row, value); finish({ refocus: true }); };
    return (
      <div ref={fieldRef} className="zen-table-editor" data-align={align} data-type="select" onMouseDown={(event) => { event.preventDefault(); setOpen(true); }}>
        <span className={`zen-table-editor__value ${typographyStyles["Body/Base/Medium"]}`}>{currentLabel}</span>
        <Icon name="icon-chevron-up-line" decorative />
        <EditorLayer>
          {/* zen-allow-overrides: the Table passes the Badge overrides Zen Studio wrote on its rows on to each option's Badge. */}
          <Popover className="zen-table-editor__popover" open={open} anchorRef={fieldRef} autoFocus search searchPlaceholder={t.searchOptions} searchValue={query} onSearchChange={setQuery}
            align={align === "right" ? "end" : "start"} style={{ minWidth: fieldRef.current?.offsetWidth }} emptyState={t.noOptionMatches(query)}
            onKeyDown={(event) => {
              const action = tableSelectKey(event, (event.target as HTMLElement).tagName === "INPUT");
              if (!action) return;
              event.preventDefault();
              if (action.kind === "leave") finish({ refocus: true });
              else if (action.kind === "pick") { if (visible[0]) pick(visible[0].value); }
              else { finish({ refocus: true }); onMove(action.direction); }
            }}
            onOpenChange={(next) => { if (!next && !done.current) revert({ refocus: false }); setOpen(next); }}
            items={items} overrides={badgeLooks}
            onSelect={(item) => pick(item.id)} />
        </EditorLayer>
      </div>
    );
  }

  // ── tags: chips + input in the cell and a suggestion list below it (Notion multi-select).
  const allSuggestions = type === "tags" ? (editor as { suggestions?: string[] }).suggestions ?? [] : [];
  const { needle, suggestions, canCreate } = tableTagsList(allSuggestions, tags, text, type === "tags");
  const addTag = (value: string) => { const next = value.trim(); if (next && !tags.includes(next)) setTags((list) => [...list, next]); setText(""); inputRef.current?.focus(); };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const action = tableEditorKey(event, { type, multiline: Boolean((editor as { multiline?: boolean }).multiline), text, needle, tags: tags.length, listed: Boolean(suggestions.length || canCreate) });
    // Shift+Enter in a multiline text: the browser's new line.
    if (!action || action.kind === "newline") return;
    event.preventDefault();
    // Escape leaves the cell and keeps what was typed (Notion); an invalid value is reverted instead of trapping focus.
    if (action.kind === "leave") { if (!commit({ refocus: true })) revert({ refocus: true }); }
    else if (action.kind === "move") commit({ refocus: true }, () => onMove(action.direction));
    else if (action.kind === "list") tableEditorFirstOption()?.focus();
    else if (action.kind === "add-tag") addTag(suggestions[0] ?? text);
    else if (action.kind === "save") commit({ refocus: true });
    else setTags((list) => list.slice(0, -1));
  };
  const inputProps = {
    className: `zen-table-editor__input ${typographyStyles["Body/Base/Medium"]}`,
    value: text,
    placeholder: editor.placeholder ?? (type === "tags" ? t.addTag : undefined),
    "aria-label": editor["aria-label"],
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
    onChange: (event: { target: { value: string } }) => { setText(event.target.value); if (error) setError(null); if (type === "tags") setOpen(true); requestAnimationFrame(autosize); },
    onKeyDown,
    // Clicking another cell or outside the table saves and leaves focus where the click landed.
    onBlur: (event: { relatedTarget: EventTarget | null }) => {
      if (event.relatedTarget instanceof Node && tableInEditorLayer(event.relatedTarget)) return;
      // Focus moving to a control inside this editor (a tag's remove button) is not leaving the cell.
      if (event.relatedTarget instanceof Node && fieldRef.current?.contains(event.relatedTarget)) return;
      if (!done.current && !commit({ refocus: false })) revert({ refocus: false });
    },
  };
  return (
    <div ref={fieldRef} className="zen-table-editor" data-align={align} data-type={type} data-invalid={error ? "true" : undefined}
      onMouseDown={(event) => {
        // Keep the caret in the input while pressing a tag's remove button (or the empty cell area); the click still fires.
        const target = event.target as HTMLElement;
        if (target === event.currentTarget || target.closest(".zen-table-editor__tags")) { event.preventDefault(); inputRef.current?.focus(); }
      }}>
      {type === "tags" ? <span ref={tagsRef} className="zen-table-editor__tags">{tags.map((tag, index) => <Tag key={`${tag}-${index}`} remove removeLabel={t.removeItem(tag)} onRemove={() => { setTags((list) => list.filter((_, i) => i !== index)); inputRef.current?.focus(); }}>{tag}</Tag>)}</span> : null}
      {type === "text"
        ? <textarea ref={(node) => { inputRef.current = node; }} rows={1} {...inputProps} />
        : <input ref={(node) => { inputRef.current = node; }} inputMode={type === "number" ? "decimal" : undefined} aria-autocomplete={type === "tags" ? "list" : undefined} aria-expanded={type === "tags" ? open : undefined} onFocus={() => { if (type === "tags") setOpen(true); }} {...inputProps} />}
      {type === "tags" && (suggestions.length || canCreate) ? (
        <EditorLayer>
          <Popover className="zen-table-editor__popover" open={open} anchorRef={fieldRef} align={align === "right" ? "end" : "start"} label={needle ? undefined : t.suggestions} style={{ minWidth: fieldRef.current?.offsetWidth }}
            onOpenChange={(next) => { setOpen(next); if (!next) inputRef.current?.focus(); }}
            items={[
              ...suggestions.map((item) => ({ id: item, label: item })),
              ...(canCreate ? [{ id: "__create__", label: t.createOption(text.trim()), leading: <Icon name="icon-plus-line" decorative /> }] : []),
            ]}
            onSelect={(item) => addTag(item.id === "__create__" ? text : item.id)} />
        </EditorLayer>
      ) : null}
      {error && rect ? (
        <EditorLayer>
          <span id={errorId} role="alert" className={`zen-table-editor__error-tooltip ${typographyStyles["Caption/Medium"]}`} style={{ top: rect.bottom + 4, left: rect.left + 16 }}>{error}</span>
        </EditorLayer>
      ) : null}
    </div>
  );
}

/**
 * Figma Table (page 1595:2631): Primitives/Table/Header (Table/Header/Size) over Primitives/Table/Data-Row of
 * Table/Cell/Default (Table/Cell/Size; padding Small × Medium; gap XSmall; 1px bottom Border/Neutral/Pale).
 * Cells use Table-Cell/Background Default · Hover (row hover) · Selected (checked rows).
 * Rows are FIXED at Table/Cell/Size (the header at Table/Header/Size): each body cell holds one line of content in its
 * Content layer, and long text ends in an ellipsis instead of growing the row. Long, multi-line content (a sheet-like
 * grid) is not this component's job.
 */
export function Table<T>({ ref, columns, rows: rowsProp, data, getRowId: getRowIdProp, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, "aria-describedby": ariaDescribedBy, caption, selectable = false, selectedIds: selectedIdsProp, defaultSelectedIds, onSelectionChange, bulkActions, sort, onSortChange, empty, onRowClick, currentRowId, editable: editableProp = false, onCellCommit, className, overrides, ...rest }: TableProps<T>) {
  const t = useZenLabels();
  const locale = useZenLocale();
  // Edits made through a shorthand `edit` / `editable` without onCellCommit: the Table's own copy of the changed fields,
  // by row id, laid over the rows it is given.
  const [edits, setEdits] = useState<Map<string, Record<string, unknown>>>(() => new Map());
  const given = rowsProp ?? data ?? [];
  const givenId = (row: T, index: number) => (getRowIdProp ? getRowIdProp(row) : tableDefaultRowId(row, index));
  const rows = tableEditedRows(given, edits, givenId);
  // What each value of a picture or badge column looks like, from the rows as given: the select lists it, and a value
  // picked here takes it (a row's own Badge override was written for the value the row had).
  const looks = new Map(columns.map((column) => [column.id, tableValueLooks(column, given, givenId, (id) => overrides?.[`${nestedSegment("Row", id)}/${column.id}/Badge`])]));
  const nest = useNested(restyled(overrides, columns, edits, looks));
  // Without getRowId: each row's `id` field, else its position (one lookup table per render, not a search per row).
  const positions = getRowIdProp ? undefined : new Map(rows.map((row, index) => [row, index]));
  const getRowId = getRowIdProp ?? ((row: T) => tableDefaultRowId(row, positions?.get(row)));
  // Selection: controlled by selectedIds, else the Table's own (from defaultSelectedIds).
  const [ownSelected, setOwnSelected] = useState<string[]>(() => defaultSelectedIds ?? []);
  const selectedIds = selectedIdsProp ?? ownSelected;
  const changeSelection = (ids: string[]) => { if (selectedIdsProp === undefined) setOwnSelected(ids); onSelectionChange?.(ids); };
  const rootRef = useRef<HTMLDivElement | null>(null);
  const setRoot = useCallback((node: HTMLDivElement | null) => {
    rootRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }, [ref]);
  const hintId = useId();
  const [editing, setEditing] = useState<(ActiveCell & { initial?: string }) | null>(null);
  /** The edit a shorthand editor commits: to onCellCommit, else into the Table's own copy of the row (numbers stay numbers). */
  const commitShorthand = (row: T, column: TableColumn<T>, field: string, value: string | string[], also?: Record<string, unknown>) => {
    if (onCellCommit) { onCellCommit(row, column.id, value); return; }
    const next = tableEditedValue((row as Record<string, unknown>)[field], value);
    const id = getRowId(row);
    setEdits((current) => new Map(current).set(id, { ...(current.get(id) ?? {}), [field]: next, ...also }));
  };
  // Each column's editor: as written, or built from its shorthand type / the Table's `editable` (null: read-only). Its
  // values come from the rows as given and as edited: a value picked away from its last row stays in the list.
  const valueRows = edits.size === 0 ? given : [...given, ...rows];
  const editors = new Map(columns.map((column) => [column.id, editorOf(column, valueRows, editableProp, commitShorthand, looks.get(column.id))]));
  const editableCols = columns.filter((column) => editors.get(column.id)).map((column) => column.id);
  const canEdit = (row: T, column: TableColumn<T>) => { const editor = editors.get(column.id); return Boolean(editor && !editor.disabled?.(row)); };
  /** `quiet`: focus returns to the cell after an edit (keyboard users continue from it) without the focus ring;
   * the ring comes back as soon as the user navigates on (arrows / Tab land on another cell). */
  const focusCell = (cell: ActiveCell, quiet = false) => requestAnimationFrame(() => tableFocusCell(rootRef.current, cell, quiet));
  /** Next editable cell in reading order (Tab) or along an axis (arrows); skips locked cells. */
  const neighbour = (from: ActiveCell, dRow: number, dCol: number, wrap = false): ActiveCell | null =>
    tableNeighbour(rows.map(getRowId), editableCols, (r, columnId) => canEdit(rows[r], columns.find((col) => col.id === columnId)!), from, dRow, dCol, wrap);
  const onCellKeyDown = (event: KeyboardEvent<HTMLTableCellElement>, cell: ActiveCell, column: TableColumn<T>) => {
    if (event.target !== event.currentTarget) return;
    const action = tableCellKey(event, editors.get(column.id)?.type ?? "text");
    if (!action) return;
    event.preventDefault();
    if ("move" in action) { const next = neighbour(cell, ...action.move); if (next) focusCell(next); return; }
    setEditing(action.initial === undefined ? cell : { ...cell, initial: action.initial });
  };
  const ids = rows.map(getRowId);
  const selection = tableSelection(ids, selectedIds);
  const { selected, allChecked, someChecked } = selection;
  const toggleAll = () => changeSelection(selection.toggleAll());
  const toggle = (id: string) => changeSelection(selection.toggle(id));
  /* Bulk actions: the bar shows while rows are selected. It leaves with the selection, so when it held the focus (Clear,
     Escape, or an action that clears the selection) Select all rows takes it, where the next selection starts. */
  const hasBulk = selectable && Boolean(bulkActions);
  const selectedCount = selectedIds.length;
  const bulkFocus = useRef(false);
  const focusSelectAll = () => requestAnimationFrame(() => tableSelectAllInput(rootRef.current)?.focus());
  const clearSelection = () => { bulkFocus.current = false; changeSelection([]); focusSelectAll(); };
  useEffect(() => {
    if (selectedCount > 0 || !bulkFocus.current) return;
    bulkFocus.current = false;
    if (!document.activeElement || document.activeElement === document.body) focusSelectAll();
    // focusSelectAll reads the ref only.
  }, [selectedCount]);
  const nextSort = (columnId: string): TableSort | null => tableNextSort(sort, columnId);
  const span = columns.length + (selectable ? 1 : 0);
  // Figma FIXED/FILL model: once a column has a fixed width, the others fill and the table scrolls when it runs out of room.
  const fixedColumns = columns.some((column) => tableFixedWidth(column.width));
  const table = (
    <div {...rest} ref={setRoot} className={["zen-table", className].filter(Boolean).join(" ")} data-fixed-columns={fixedColumns ? "true" : undefined}>
      {editableCols.length ? <VisuallyHidden id={hintId}>{t.editableCellHint}</VisuallyHidden> : null}
      <table className="zen-table__table" aria-label={caption ? undefined : ariaLabel} aria-labelledby={ariaLabelledBy} aria-describedby={ariaDescribedBy}>
        {/* Table titles are Heading/4. */}
        {caption ? <caption className={`zen-table__caption ${typographyStyles["Heading/4"]}`}>{caption}</caption> : null}
        <colgroup>
          {selectable ? <col className="zen-table__col-select" /> : null}
          {columns.map((column) => <col key={column.id} style={column.width ? { width: column.width } : undefined} />)}
        </colgroup>
        <thead>
          <tr>
            {selectable ? (
              <th scope="col" className="zen-table__header zen-table__select">
                {nest.at("Header")("Checkbox", <Checkbox className="zen-table__checkbox" label={<VisuallyHidden>{t.selectAllRows}</VisuallyHidden>} checked={allChecked} indeterminate={someChecked} onCheckedChange={toggleAll} />)}
              </th>
            ) : null}
            {columns.map((column) => {
              const sorted = tableSortedAs(sort, column.id);
              const label = (
                <>
                  {column.icon ? renderIcon(column.icon) : null}
                  <span className={`zen-table__label ${typographyStyles["All-Caps/S"]}`}>{column.header}</span>
                  {column.sortable ? <Icon name={tableSortIcon(sorted)} decorative /> : null}
                </>
              );
              return (
                <th key={column.id} scope="col" className="zen-table__header" style={tableFixedWidth(column.width)} data-fill={fixedColumns && !column.width ? "true" : undefined} data-align={column.align ?? "left"} data-sorted={sorted ? "true" : undefined} aria-sort={tableAriaSort(sorted, column.sortable)}>
                  {column.sortable
                    ? <button type="button" className="zen-table__sort" onClick={() => onSortChange?.(nextSort(column.id))}>{label}</button>
                    : <span className="zen-table__head">{label}</span>}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && empty ? <tr><td className="zen-table__empty" colSpan={span}>{nest.slot(empty)}</td></tr> : null}
          {rows.map((row, index) => {
            const id = getRowId(row);
            const isSelected = selected.has(id);
            const isCurrent = currentRowId != null && id === currentRowId;
            const rowNest = nest.at("Row", id);
            return (
              <tr key={id} className="zen-table__row" data-selected={isSelected || isCurrent ? "true" : undefined} aria-selected={selectable ? isSelected : undefined} aria-current={isCurrent ? "true" : undefined}
                data-clickable={onRowClick ? "true" : undefined} tabIndex={onRowClick ? 0 : undefined}
                // The row opens its item unless the click belongs to a control inside it, ends a text selection, or comes
                // from a portal (a Menu, Popover or Dialog opened from the row bubbles through React but is not in the row).
                onClick={onRowClick ? (event) => {
                  if (tableRowIgnoresClick(event.target as Element, event.currentTarget)) return;
                  onRowClick(row);
                } : undefined}
                onKeyDown={onRowClick ? (event) => {
                  if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
                  event.preventDefault();
                  onRowClick(row);
                } : undefined}>
                {selectable ? (
                  <td className="zen-table__cell zen-table__select">
                    <div className="zen-table__content">{rowNest("Checkbox", <Checkbox className="zen-table__checkbox" label={<VisuallyHidden>{t.selectRow(index + 1)}</VisuallyHidden>} checked={isSelected} onCheckedChange={() => toggle(id)} />)}</div>
                  </td>
                ) : null}
                {columns.map((column, columnIndex) => {
                  const cell = { row: id, col: column.id };
                  const cellNest = rowNest.at(column.id);
                  const editable = canEdit(row, column);
                  const isEditing = editable && editing?.row === id && editing.col === column.id;
                  const open = column.onOpen ? (
                    <span className="zen-table__open">{/* zen-allow-compact-button: an App Store-style "Open" pill that appears on row hover inside a 52px cell. */}{cellNest("Open", <Button appearance="main" level="tertiary" size="xs" onClick={(event) => { event.stopPropagation(); column.onOpen!(row); }}>{column.openLabel ?? t.open}</Button>)}</span>
                  ) : null;
                  const editor = editors.get(column.id);
                  // Figma Table/Cell/Default › Content: the one-line slot that keeps the row at Table/Cell/Size.
                  // A date column shows its ISO days in the locale's short form ("25/10").
                  const dayLocale = editor?.type === "date" ? locale : null;
                  const content = <div className="zen-table__content">{cellOf(column, row, index, cellNest, dayLocale, columnIndex === 0)}</div>;
                  if (!editor) return <td key={column.id} className="zen-table__cell" data-align={column.align ?? "left"} data-open={open ? "true" : undefined}>{content}{open}</td>;
                  return (
                    <td key={column.id} className="zen-table__cell" data-align={column.align ?? "left"} data-editable={editable ? "true" : "false"} data-editing={isEditing ? "true" : undefined} data-open={open ? "true" : undefined}
                      data-cell={`${id}::${column.id}`} tabIndex={editable && !isEditing ? 0 : undefined} aria-describedby={editable ? hintId : undefined}
                      // One press edits (Notion). It starts on mousedown, not click, so a layout shift caused by the previous
                      // cell saving can't swallow the click. The open editor is blurred first so it saves; interactive
                      // content inside the cell (e.g. the Open button) keeps its own click.
                      onMouseDown={editable && !isEditing ? (event) => {
                        if (event.button !== 0 || tableOwnsClick(event.target as Element, event.currentTarget)) return;
                        event.preventDefault();
                        const active = document.activeElement as HTMLElement | null;
                        if (active && rootRef.current?.contains(active)) active.blur();
                        setEditing(cell);
                      } : undefined}
                      onKeyDown={editable && !isEditing ? (event) => onCellKeyDown(event, cell, column) : undefined}
                      onBlur={editable ? (event) => { delete event.currentTarget.dataset.quiet; } : undefined}>
                      {isEditing
                        // The original content stays (hidden) so the column width and row height never change;
                        // the editor overlays the cell.
                        ? <><div className="zen-table__content zen-table__cell-ghost" aria-hidden="true">{cellOf(column, row, index, cellNest, dayLocale, columnIndex === 0)}</div><TableCellEditorView editor={editor} row={row} initial={editing?.initial} align={column.align ?? "left"}
                            content={column.cell ? undefined : column.content} looks={looks.get(column.id)} cells={column.cell ? undefined : column.cells}
                            onDone={({ refocus }) => { setEditing((current) => (current?.row === id && current.col === column.id ? null : current)); if (refocus) focusCell(cell, true); }}
                            onMove={(direction) => { const next = neighbour(cell, 0, direction, true); if (next) focusCell(next); }} /></>
                        : <>{content}{open}</>}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
  if (!hasBulk) return table;
  return (
    <div className="zen-table-scope">
      {table}
      {selectedCount > 0 ? (
        <TableBulkBar count={selectedCount} actions={typeof bulkActions === "function" ? bulkActions(selectedIds) : bulkActions ?? []} onClear={clearSelection}
          onFocusInside={(inside) => { bulkFocus.current = inside; }} />
      ) : null}
    </div>
  );
}

/**
 * The bulk-action bar: Clear selection, the count, then the actions. Actions that don't fit the dock's width move, from
 * the end, into a More menu. It renders every action, measures (before paint) and keeps what fits; a width change of
 * the dock measures again.
 */
function TableBulkBar({ count, actions, onClear, onFocusInside }: { count: number; actions: TableBulkAction[]; onClear: () => void; onFocusInside: (inside: boolean) => void }) {
  const t = useZenLabels();
  const dockRef = useRef<HTMLDivElement>(null);
  // The count's text width changes with the count, so a new count measures again too.
  const key = `${actions.length}:${count}`;
  const [fit, setFit] = useState<{ key: string; shown: number } | null>(null);
  const measured = fit !== null && fit.key === key;
  const shown = measured ? fit.shown : actions.length;
  useLayoutEffect(() => {
    const bar = dockRef.current?.firstElementChild as HTMLElement | null | undefined;
    if (measured || !dockRef.current || !bar) return;
    setFit({ key, shown: tableFittingActions(dockRef.current, bar) });
  });
  // Measure again when the room changes (the dock's width) or the buttons do (density, size tokens): Clear selection is
  // always there and sized like every action.
  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return undefined;
    return tableWatchBulkRoom(dock, () => setFit(null));
  }, []);
  const visible = tableGroupActions(actions.slice(0, shown));
  const overflow = actions.slice(shown);
  const menuItems: MenuEntry[] = tableBulkMenuItems(overflow);
  return (
    <div ref={dockRef} className="zen-table__bulk-dock">
      <PopoverBulkAction className="zen-table__bulk" aria-label={t.selectedRowActions(count)}
        // React events bubble out of the More menu's portal: the focus there still counts as inside the bar.
        onFocus={() => onFocusInside(true)}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onFocusInside(false); }}
        // Escape in the open More menu closes the menu only.
        onKeyDown={(event) => { if (event.key === "Escape" && event.currentTarget.contains(event.target as Node)) { event.preventDefault(); onClear(); } }}>
        <IconButton data-bulk-clear="" appearance="flat" level="primary" size="md" icon={<Icon name="icon-x-medium-line" />} aria-label={t.clearSelection} onClick={onClear} />
        <span className={`zen-table__bulk-count ${typographyStyles["Body/Base/Medium"]}`} role="status">{t.rowsSelected(count)}</span>
        <PopoverBulkActionDivider data-bulk-lead="" />
        {visible.map((group, index) => (
          <Fragment key={group.key}>
            {index ? <PopoverBulkActionDivider /> : null}
            <PopoverBulkActionGroup aria-label={group.label}>
              {group.actions.map((action) => (
                <IconButton key={action.id} data-bulk-action="" appearance="flat" level="primary" size="md" icon={action.icon} aria-label={action.label} disabled={action.disabled} onClick={action.onClick} />
              ))}
            </PopoverBulkActionGroup>
          </Fragment>
        ))}
        {overflow.length ? (
          <Menu align="end" items={menuItems}
            trigger={<IconButton appearance="flat" level="primary" size="md" icon={<Icon name="icon-dots-horizontal-line" />} aria-label={t.moreActions} />} />
        ) : null}
      </PopoverBulkAction>
    </div>
  );
}

/** Figma Primitives/Table/Cell/Text-Cell (1603:3247): Label (Body/Base Regular or Bold, Strongest) + optional Subtext
 * (Caption/Regular 11/16, Light), gap 3XSmall — the same Subtext every Avatar/Photo/Icon/Dock cell renders. */
export function TableText({ ref, children, caption, bold = false, ...rest }: {
  /** Forwarded to the root `<span>` element. */
  ref?: Ref<HTMLSpanElement>;
  /** The cell's label. */
  children: ReactNode;
  /** Optional Subtext under the label. */
  caption?: ReactNode;
  /** Render the label in Body/Base/Bold. */
  bold?: boolean;
}) {
  return (
    <span {...dataAttributes(rest)} ref={ref} className="zen-table-text">
      <span className={`zen-table-text__label ${typographyStyles[bold ? "Body/Base/Bold" : "Body/Base/Regular"]}`}>{children}</span>
      {caption ? <span className={`zen-table-text__caption ${typographyStyles["Caption/Regular"]}`}>{caption}</span> : null}
    </span>
  );
}

/** Figma Avatar-Cell / Photo-Cell / Basic-Icon-Cell / Dock-Icon-Cell: a visual + Text-Cell (gap Small). The visual follows
 * the Subtext: Avatar/Photo/Dock Icon XSmall 24px (Icon base 20px) without a caption, Small 32px (Icon lg 28px) with one.
 * In the first column a Dock Icon is Small with or without a caption (harness table/first-column-dock-icon-small).
 * `bold` (Figma Bold, default No in every media cell): the label in Body/Base/Bold instead of Body/Base/Regular. */
export function TableMedia({ ref, media, children, caption, bold = false, ...rest }: {
  /** Forwarded to the root `<span>` element. */
  ref?: Ref<HTMLSpanElement>;
  /** The visual: Avatar, photo, Icon or DockIcon. */
  media: ReactNode;
  /** The cell's label. */
  children: ReactNode;
  /** Optional Subtext under the label. */
  caption?: ReactNode;
  /** Render the label in Body/Base/Bold. */
  bold?: boolean;
}) {
  return (
    <span {...dataAttributes(rest)} ref={ref} className="zen-table-media">
      <span className="zen-table-media__visual">{media}</span>
      <TableText caption={caption} bold={bold}>{children}</TableText>
    </span>
  );
}

/** Figma Trend-Cell (1603:14279): a Medium Subtle Badge — Up green with icon-trend-up-01-line, Down red with
 * icon-trend-down-01-line, Neutral grey with icon-minus-line. */
export function TableTrend({ ref, trend, children, ...rest }: {
  /** Forwarded to the root `<span>` element (the Badge). */
  ref?: Ref<HTMLSpanElement>;
  /** Direction: up (green), down (red) or neutral (grey). */
  trend: TableTrendDirection;
  /** The Badge text. */
  children: ReactNode;
}) {
  return trendBadge(trend, children, ref, rest);
}

/** The Badge of a Trend-Cell (TableTrend, and a column's `content: "trend"`, where it is the cell's own layer). */
function trendBadge(trend: TableTrendDirection, children: ReactNode, ref?: Ref<HTMLSpanElement>, data?: object) {
  const { theme, icon } = tableTrendLook(trend);
  return <Badge {...dataAttributes(data ?? {})} ref={ref} size="medium" theme={theme} background="subtle" leading={<Icon name={icon} decorative />}>{children}</Badge>;
}

/** Figma Badge-Cell (1603:6158): an Items slot of Badge/Size=Medium, gap 2XSmall. */
export function TableBadges({ ref, children, ...rest }: {
  /** Forwarded to the root `<span>` element. */
  ref?: Ref<HTMLSpanElement>;
  /** The Badges. */
  children: ReactNode;
}) {
  return <span {...dataAttributes(rest)} ref={ref} className="zen-table-items">{children}</span>;
}

/** Figma Tag-Cell (1603:23304): an Items slot of Tag (Medium), gap 2XSmall. */
export function TableTags({ ref, children, ...rest }: {
  /** Forwarded to the root `<span>` element. */
  ref?: Ref<HTMLSpanElement>;
  /** The Tags. */
  children: ReactNode;
}) {
  return <span {...dataAttributes(rest)} ref={ref} className="zen-table-items">{children}</span>;
}

/** A column's editor: as written, else built from its shorthand type or the Table's `editable` over the row's field. */
function editorOf<T>(column: TableColumn<T>, rows: T[], tableEditable: boolean, commit: (row: T, column: TableColumn<T>, field: string, value: string | string[], also?: Record<string, unknown>) => void, looks?: TableValueLooks): TableCellEditor<T> | null {
  return tableEditorOf<T, TableCellEditor<T>, TableColumn<T>>(column, rows, tableEditable, commit, looks);
}

/** The Table's overrides with each badge value picked in the Table drawn as that value is elsewhere in its column. */
function restyled<T>(overrides: NestedOverrides | undefined, columns: TableColumn<T>[], edits: Map<string, Record<string, unknown>>, looks: Map<string, TableValueLooks | undefined>): NestedOverrides | undefined {
  let out: Record<string, Readonly<Record<string, unknown>>> | undefined;
  for (const [id, patch] of edits) {
    for (const column of columns) {
      const field = column.field ?? column.id;
      if (column.content !== "badge" || !looks.get(column.id) || !(field in patch)) continue;
      const layer = `${nestedSegment("Row", id)}/${column.id}/Badge`;
      const look = looks.get(column.id)?.get(tableTextOf(patch[field]))?.badge;
      if (!look && !overrides?.[layer]) continue;
      out ??= { ...overrides };
      // A value no row shows with a look draws as the plain cell Badge.
      out[layer] = look ?? {};
    }
  }
  return out ?? overrides;
}

/** A media cell's visual (Figma Avatar / Photo / Basic-Icon / Dock-Icon cell), sized and themed by tableCellVisual. */
function cellVisual(content: "avatar" | "photo" | "icon" | "dock-icon", captioned: boolean, media: string, label: string, nest: Nest, lead = false): ReactNode {
  const visual = tableCellVisual(content, captioned, media, label, lead);
  if (visual.kind === "icon") return nest("Icon", <Icon name={visual.name} size={visual.size} decorative />);
  if (visual.kind === "dock-icon") return nest("Dock-Icon", <DockIcon icon={visual.icon} size={visual.size} theme="neutral" background="subtle" />);
  return nest("Avatar", <Avatar size={visual.size} shape={visual.shape} background={visual.background} alt="" theme={visual.theme} src={visual.src}>{visual.initials}</Avatar>);
}

/**
 * A column's cell from its row: its own `cell` (the page's content, outside the nested scope), else its `content` drawn
 * from the row's fields (TableCellContent), each drawn component a nested layer of the cell (`nest`).
 */
function cellOf<T>(column: TableColumn<T>, row: T, index: number, nest: Nest, dayLocale: string | null = null, lead = false): ReactNode {
  if (column.cell) return nest.slot(column.cell(row, index));
  const { value, label, caption, media, bold, name, content } = tableCellModel(column, row, index);
  // The Content slot's layer for this value (the page's own instance, outside the Table's nested scope).
  const layer = tableLayerOf(column.cells, value);
  if (layer !== undefined) return nest.slot(layer);
  // Figma media cells: the visual is XSmall (24, Icon 20) on one line, Small (32, Icon 28) over a Subtext.
  switch (content) {
    case "avatar":
    case "photo":
    case "icon":
    case "dock-icon":
      return <TableMedia caption={caption} bold={bold} media={cellVisual(content, Boolean(caption), media, label, nest, lead)}>{label}</TableMedia>;
    case "badge":
    case "tag": {
      const items = tableCellItems(value);
      return content === "badge"
        ? <TableBadges>{items.map((item, at) => nest("Badge", <Badge key={item} size="medium" theme="neutral" background="subtle" leadingIcon={false}>{item}</Badge>, items.length > 1 ? at : undefined))}</TableBadges>
        : <TableTags>{items.map((item, at) => nest("Tag", <Tag key={item}>{item}</Tag>, items.length > 1 ? at : undefined))}</TableTags>;
    }
    case "trend": {
      if (!label) return null;
      return nest("Badge", trendBadge(tableTrendOf(label), label));
    }
    case "progress":
      return nest("Progress-Bar", <ProgressBar value={tableProgressValue(value)} label aria-label={name} />);
    case "checkbox":
      return nest("Checkbox", <Checkbox defaultChecked={value === true} aria-label={name} />);
    case "toggle":
      // Figma Control-Cell Type=Toggle (1603:14284): Toggle-Button Size=Medium (36 × 20, the default size).
      return nest("Toggle-Button", <ToggleButton defaultChecked={value === true} aria-label={name} />);
    case "actions":
      return column.actions?.length ? <RowActions actions={column.actions} row={row} index={index} nest={nest} /> : null;
    default:
      return label ? <TableText caption={caption} bold={bold}>{dayLocale ? dayText(label, dayLocale) : label}</TableText> : null;
  }
}

/**
 * A column's `actions` drawn as Figma's Actions-Cell: Button/Icon-Flat Medium Primary (IconButton, flat) in a row of
 * gap XSmall at the cell's end; each is the row's nested layer "Button" (`Button[i]` for several), named with its row.
 */
function RowActions<T>({ actions, row, index, nest }: { actions: TableRowAction<T>[]; row: T; index: number; nest: Nest }) {
  const t = useZenLabels();
  return (
    <TableActions>
      {actions.map((action, at) => nest("Button", (
        <IconButton key={action.id} appearance="flat" level={action.level ?? "primary"} size={action.size ?? "md"} icon={action.icon} aria-label={t.rowAction(action.label, index + 1)} tooltip={action.label} onClick={action.onClick ? () => action.onClick?.(row, index) : undefined} />
      ), actions.length > 1 ? at : undefined))}
    </TableActions>
  );
}

/** Figma Actions-Cell: icon buttons (Button/Icon-Flat Medium), gap XSmall, aligned to the cell's end. */
export function TableActions({ ref, children, ...rest }: {
  /** Forwarded to the root `<span>` element. */
  ref?: Ref<HTMLSpanElement>;
  /** The icon buttons. */
  children: ReactNode;
}) {
  return <span {...dataAttributes(rest)} ref={ref} className="zen-table-actions">{children}</span>;
}
