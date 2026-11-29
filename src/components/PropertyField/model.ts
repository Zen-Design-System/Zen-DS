import { typographyStyles } from "../../tokens/typography.generated";
// The cells' icons (the + of People and Tags, the Create row) draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";
import type { ZenLabels } from "../_shared/labels";

/*
 * PropertyField's framework-free part (the web core, src/core): the value cells' states and tones, how a cell and its
 * picker are named, how a date value reads, the People / Tags picker's list (search, toggle, Create row), the + after
 * the label, the text cell's keys, and where focus goes when a picker closes (DOM only, run in handlers and effects).
 * React's PropertyField family and the Vue port both draw from it (tools/code-languages/vue-parity.mjs).
 */

/** Figma .Primitives/Input/Property-Value State: Default (empty) · Inputted · Hover · Editing. Pass it only to draw a
 *  fixed state (docs, matrices); a live cell finds its own. */
export type PropertyValueState = "default" | "inputted" | "hover" | "editing";
/** Figma .Primitives/Input/Property-Icon Tone: the colour of an option's icon, by what it means (Content/<Tone>/Light). */
export type PropertyIconTone = "neutral" | "accent" | "info" | "positive" | "warning" | "negative";

/** The cell's class, with the caller's. */
export const propertyValueClass = (className?: string) => ["zen-property-value", className].filter(Boolean).join(" ");
/** The value's and the placeholder's text style (Body/Base/Medium). */
export const propertyValueText = typographyStyles["Body/Base/Medium"];
/** The row's label (Body/Base/Regular). */
export const propertyLabelClass = `zen-property-field__name ${typographyStyles["Body/Base/Regular"]}`;

/** The state a live cell draws: the fixed `state`, else Editing while it edits or its picker is open, Inputted with a value. */
export const propertyValueState = (fixed: PropertyValueState | undefined, editing: boolean, filled: boolean): PropertyValueState =>
  fixed ?? (editing ? "editing" : filled ? "inputted" : "default");

/**
 * How a cell button is named: inside a PropertyField by the row's label and its own value (`aria-labelledby` "<label>
 * <value>"), else by its `aria-label`.
 */
export const propertyCellNaming = (rowLabelId: string | undefined, valueId: string, ariaLabel: string | undefined) => ({
  "aria-labelledby": rowLabelId ? `${rowLabelId} ${valueId}` : undefined,
  "aria-label": rowLabelId ? undefined : ariaLabel,
});

/** How a picker's list is named: its own `popoverLabel`, else the row's label, else the cell's `aria-label`. */
export const propertyPickerNaming = (hasPopoverLabel: boolean, rowLabelId: string | undefined, ariaLabel: string | undefined) => ({
  "aria-labelledby": hasPopoverLabel ? undefined : rowLabelId,
  "aria-label": hasPopoverLabel || rowLabelId ? undefined : ariaLabel,
});

/**
 * The + after a row's label (Figma Action). A cell's picker opener says it opens a listbox, whether it is open and, while
 * open, which one; an app's own `action` says none of it.
 */
export const propertyAddAria = (expanded: boolean | undefined, controls: string | undefined) => ({
  "aria-haspopup": controls ? ("listbox" as const) : undefined,
  "aria-expanded": controls ? expanded : undefined,
  "aria-controls": expanded ? controls : undefined,
});

/** The + of People and Tags: `addLabel`, else the locale's "Add <label>" with the row's text label or the cell's name. */
export const propertyAddName = (labels: ZenLabels, addLabel: string | undefined, rowLabelText: string | undefined, ariaLabel: string | undefined) =>
  addLabel ?? labels.propertyAdd(rowLabelText ?? ariaLabel ?? "");

/** The text cell's keys while it edits: Enter saves, Escape keeps the old text; both hand focus back to the value. */
export const propertyTextKey = (key: string): "save" | "cancel" | null => (key === "Enter" ? "save" : key === "Escape" ? "cancel" : null);

// ——— PropertyDate ————————————————————————————————————————————————————————————————————————————————————————

/** A day as a Date or an ISO string ("2026-06-07", "2026-06-07T09:00"), read in local time (never UTC). */
export type PropertyDateValue = Date | string;

/** The day of a PropertyDate value: a Date as it is, an ISO string in local time, null for an unreadable string. */
export const propertyDateOf = (value: PropertyDateValue | null | undefined): Date | null | undefined => {
  if (value === undefined || value === null || value instanceof Date) return value;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0)) : null;
};

/** How the day reads for the locale (Intl.DateTimeFormat; PropertyDate's default `{ dateStyle: "long" }`). */
export const propertyDateText = (locale: string, format: Intl.DateTimeFormatOptions, date: Date) => new Intl.DateTimeFormat(locale, format).format(date);

// ——— PropertyPeople and PropertyTags ———————————————————————————————————————————————————————————————————————

/** The value of the Create "…" row of PropertyTags' picker. */
export const PROPERTY_CREATE = "__create";

type PickerOption = { value: string; label: unknown };
/** An option's text for the search: its label when it is text, else its value. */
const optionText = (option: PickerOption) => (typeof option.label === "string" ? option.label : option.value);

/** The chosen options in the value's order; values no option has are left out. */
export const propertyChosen = <O extends PickerOption>(options: readonly O[], value: readonly string[]): O[] =>
  value.map((id) => options.find((option) => option.value === id)).filter((option): option is O => Boolean(option));

/**
 * The picker's rows for a query: the options whose text contains it (all of them without one), and whether a Create
 * row is offered — only with `onCreate`, for a query no option's text equals.
 */
export function propertyPickerList<O extends PickerOption>(options: readonly O[], query: string, creatable: boolean): { visible: O[]; create: boolean } {
  const needle = query.trim().toLowerCase();
  return {
    visible: options.filter((option) => !needle || optionText(option).toLowerCase().includes(needle)),
    create: Boolean(creatable && needle && !options.some((option) => optionText(option).toLowerCase() === needle)),
  };
}

/** The value after picking `id`: one person (`single`) replaces it; otherwise the pick adds the option or removes it. */
export const propertyToggle = (list: readonly string[], id: string, single: boolean | undefined): string[] =>
  single ? [id] : list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

// ——— Focus when a picker closes (DOM only) ———————————————————————————————————————————————————————————————————

/** Where focus is when the + or the cell opens People's or Tags' picker: the element to hand it back to on close. */
export const propertyOpener = (): HTMLElement | null => {
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body ? active : null;
};

/**
 * After People's or Tags' picker closed: focus goes back to the + that opened it (Popover's own Escape focuses the
 * cell's first chip instead). Focus that moved elsewhere (a click on another field, Tab) stays where it went.
 */
export function propertyRestoreOpener(opener: HTMLElement | null, cell: HTMLElement | null) {
  const active = document.activeElement;
  if (opener?.isConnected && (!active || active === document.body || cell?.contains(active))) opener.focus({ preventScroll: true });
}

/** After a single-value picker closed with focus left on nothing (the body): focus goes back to its cell. */
export function propertyReturnFocus(cell: HTMLElement | null) {
  if (document.activeElement === document.body) cell?.focus({ preventScroll: true });
}
