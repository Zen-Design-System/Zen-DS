import type { VNode, VNodeChild } from "vue";
import type { ButtonLevel, ButtonSize, IconName, TableAlign, TableCellContent, TableCellEditorType } from "@zen-ds/core";

/*
 * The Table's data shapes (React: Table.tsx). An app keeps columns, editors and actions in a ref, so where React takes a
 * node they take text or a VNode, never VNodeChild (README); a column's `cell` function may return any content.
 */

/** Text or a VNode, where React takes a node. */
type TableContent = string | number | VNode;

/**
 * One button of a column's Figma Actions-Cell (`content: "actions"`): a Button/Icon-Flat (IconButton, flat appearance)
 * for every row.
 */
export interface TableRowAction<T> {
  id: string;
  /** Figma Leading-Icon-Src: an icon name or an icon VNode. */
  icon: IconName | VNode;
  /** The button's accessible name and tooltip ("Edit", "Delete", "More actions"); the row's position is added for screen readers. */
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
  header: TableContent;
  /** Figma Align: numbers, amounts and actions align right. */
  align?: TableAlign;
  /** CSS width, e.g. "120px" or "40%": a fixed length is the column's fixed width (Figma FIXED), a percentage a share. */
  width?: string;
  /** Figma Type=Sort: the header becomes a sort button (chevron-selector-vertical). */
  sortable?: boolean;
  /** Figma Icon: a 12px leading icon before the header label — an icon name or an icon VNode. */
  icon?: IconName | VNode;
  /** Cell content for a row (the Table* cell primitives or any component); without it the column draws its `content`. */
  cell?: (row: T, index: number) => VNodeChild;
  /** Figma Content of the column's cells when there is no `cell` (default `text`). */
  content?: TableCellContent;
  /** Figma Actions-Cell's buttons when `content` is `actions`, the same for every row. */
  actions?: TableRowAction<T>[];
  /** The row field the cell draws (default: the column's id). */
  field?: string;
  /** Figma Subtext: a second line under the label, from this row field (text, avatar, photo, icon and dock-icon cells). */
  captionField?: string;
  /** The picture (avatar, photo) or the icon name (icon, dock-icon) of each row, from this row field. */
  mediaField?: string;
  /** Figma Bold: the label in Body/Base/Bold (text, avatar, photo, icon and dock-icon cells). */
  bold?: boolean;
  /** Makes the column's cells editable in place: a full editor, or only its type (`true` is text). */
  edit?: TableCellEditor<T> | TableCellEditorType | true;
  /** Figma Table/Cell/Default › Content slot by value: the layer a cell holds for each value of the row's `field`. */
  cells?: Record<string, TableContent>;
  /** Figma Open-Button: an XSmall Tertiary "Open" button on the right of the cell while its row is hovered. */
  onOpen?: (row: T) => void;
  /** Label of the Open button (default: the locale's "Open"). */
  openLabel?: TableContent;
}

type TableEditorBase<T> = {
  placeholder?: string;
  /** Return an error message to keep the cell in Edit and flag it; commit is blocked until it passes. */
  validate?: (value: string, row: T) => string | undefined | null;
  /** Row-level lock (e.g. archived rows). */
  disabled?: (row: T) => boolean;
  "aria-label"?: string;
};

/** In-place editor for a column: text / number (input), select (Popover list), tags or date (DatePicker). */
export type TableCellEditor<T> =
  | (TableEditorBase<T> & { type?: "text" | "number"; value: (row: T) => string; onCommit: (row: T, value: string) => void;
      /** Text only: Shift+Enter inserts a line break (Enter still saves). */
      multiline?: boolean })
  | (TableEditorBase<T> & { type: "select"; value: (row: T) => string;
      /** `photoSrc`: the option's picture (a person's photo), drawn as Popover/Item Avatar-Small. */
      options: Array<{ value: string; label: TableContent; photoSrc?: string }>; onCommit: (row: T, value: string) => void })
  | (Omit<TableEditorBase<T>, "validate"> & { type: "tags"; value: (row: T) => string[]; onCommit: (row: T, value: string[]) => void; suggestions?: string[] })
  /** A day: a DatePicker under the cell (a DatePickerSheet on a phone); `value` and the commit are ISO days ("2026-10-25"). */
  | (Omit<TableEditorBase<T>, "validate"> & { type: "date"; value: (row: T) => string; onCommit: (row: T, value: string) => void });

/** One action of a Table's bulk-action bar (`bulkActions`). */
export interface TableBulkAction {
  /** Stable id: the key and the More menu item's id. */
  id: string;
  /** Icon name or VNode: the icon-only button in the bar, the item's icon in the More menu. */
  icon: IconName | VNode;
  /** The action and how many rows it touches ("Archive 3 projects"): the button's aria-label and tooltip, the menu item's text. */
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Names a group (e.g. "Payment"): consecutive actions of one group sit together, a divider separates groups. */
  group?: string;
}
