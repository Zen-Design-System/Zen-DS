import { typographyStyles } from "../../tokens/typography.generated";
import type { ZenLabels } from "../_shared/labels";
import { scaleKey } from "../_shared/scale";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/*
 * Chip's framework-free part (the web core, src/core): the Figma axes, the choice an Advanced chip keeps itself, what the
 * button and its parts render for a set of props, the keys it answers and how a pick changes the choice. React's Chip
 * and the Vue port both draw from it (tools/code-languages/vue-parity.mjs).
 */

/** Figma's three Chip/Pill component sets. */
export const chipVariants = ["advanced", "normal", "number-only"] as const;
export const chipSizes = ["xsmall", "small", "medium"] as const;
/** Black-Overlay and White-Overlay: chips on a colour band or photo, in static tokens (as Button's overlay levels). */
export const chipLevels = ["primary", "secondary", "black-overlay", "white-overlay"] as const;
export const chipThemes = ["text-only", "leading-icon", "leading-photo"] as const;
export const chipStates = ["default", "hover", "press", "focused", "placeholder", "disabled"] as const;

export type ChipVariant = (typeof chipVariants)[number];
/** CSS / Figma key (the `data-size` value). */
type ChipSizeKey = (typeof chipSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type ChipSize = "xs" | "sm" | "md" | "xsmall" | "small" | "medium";
/** A Figma level, or `"overlay"`: the default overlay, Black-Overlay. */
export type ChipLevel = (typeof chipLevels)[number] | "overlay";
export type ChipTheme = (typeof chipThemes)[number];
export type ChipState = (typeof chipStates)[number];
export type ChipSelectionMode = "single" | "multiple";

/** The `data-size` key of a size spelling. */
export const chipSizeKey = (size: ChipSize): ChipSizeKey => scaleKey(size, chipSizes);

/** Text of a label made of text (a string or a number), else null. */
export const chipText = (node: unknown): string | null => (typeof node === "string" || typeof node === "number" ? String(node) : null);

/** A Popover item as the chip reads it. */
type ChipChoiceItem = { id: string; label?: unknown; selected?: boolean; photoSrc?: string; leading?: unknown };

/** The choice a chip keeps itself, keyed by what it started from (null until it is used). */
export type ChipOwnChoice = { key: string; selected: boolean; ids: string[] };

/**
 * The chip's choice. It keeps the choice itself when nobody listens to picks (see `popoverItems`), or when it is
 * uncontrolled (defaultSelected without selected) and only told about them. What it starts from is its key: when those
 * props change (an edit in Zen Studio, new data), it starts from them again.
 */
export function chipChoice<Item extends ChipChoiceItem, Leading>({
  variant, selected, defaultSelected, popoverItems, hasCreate, hasSelectListener, own, selectionCount, children, popoverLabel, photoSrc, leading,
}: {
  variant: ChipVariant;
  /** `selected` (or the deprecated `select`). */
  selected: boolean | undefined;
  defaultSelected: boolean | undefined;
  popoverItems: Item[] | undefined;
  /** `onPopoverCreate` is set. */
  hasCreate: boolean;
  /** `onPopoverSelect` is set. */
  hasSelectListener: boolean;
  own: ChipOwnChoice | null;
  selectionCount: number | undefined;
  /** The label as given (text or a node) and the popover's label: only their text is read. */
  children: unknown;
  popoverLabel: unknown;
  photoSrc: string | undefined;
  leading: Leading | undefined;
}) {
  const isNumberOnly = variant === "number-only";
  const uncontrolled = selected === undefined && defaultSelected !== undefined;
  const ownsChoice = !isNumberOnly && popoverItems !== undefined && !hasCreate && (!hasSelectListener || uncontrolled);
  const startItems = ownsChoice ? (popoverItems ?? []).filter((item) => item.selected) : [];
  const key = `${selected}|${defaultSelected}|${startItems.map((item) => item.id).join("\u0000")}`;
  const mine = own?.key === key ? own : null;
  // Picks turn a filter chip Selected (× clears it): one that says so (selected / defaultSelected) or starts with nothing
  // picked. A chip that starts on a value without being Selected (a period picker) only changes that value.
  const picksSelect = selected !== undefined || defaultSelected !== undefined || startItems.length === 0;
  const select = mine && (picksSelect || !ownsChoice) ? mine.selected : selected ?? defaultSelected ?? false;
  // Uncontrolled (defaultSelected): a Normal or Number-only chip turns itself on and off; an Advanced chip clears itself,
  // then tells onClearSelection.
  const ownsToggle = !ownsChoice && variant !== "advanced" && uncontrolled;
  const ownsClear = variant === "advanced" && (ownsChoice || uncontrolled);
  // Once a chip that keeps the choice is used, what it shows comes from that choice (until then, from its props): the one
  // picked value as its label, with its photo or icon, else its placeholder. The placeholder is the label it was given,
  // unless that label is the value it started with (a page captured with one value on), then the popover's label.
  const used = ownsChoice ? mine : null;
  const ids = used?.ids ?? startItems.map((item) => item.id);
  const usedItems = used ? popoverItems?.map((item) => ({ ...item, selected: used.ids.includes(item.id) })) : undefined;
  const count = ownsChoice ? (used ? used.ids.length : selectionCount ?? startItems.length) : selectionCount;
  const picked = used?.ids.length === 1 ? popoverItems?.find((item) => item.id === used.ids[0]) : undefined;
  const startedOnValue = chipText(children) !== null && startItems.some((item) => chipText(item.label) === chipText(children));
  const placeholder: "children" | "popoverLabel" = startedOnValue && chipText(popoverLabel) !== null ? "popoverLabel" : "children";
  /** Where the label comes from: the chip's own label, the popover's label (the placeholder) or the picked item. */
  const labelFrom: "children" | "popoverLabel" | "picked" = used ? (picked ? "picked" : placeholder) : "children";
  // A photo or icon that came from the start value leaves with it (usedPhoto null: no photo).
  const fromStart = (media: unknown) => media !== undefined && startItems.some((item) => item.photoSrc === media || item.leading === media);
  const pickedIcon = typeof picked?.leading === "string" ? picked.leading : undefined;
  const usedPhoto = used ? picked?.photoSrc ?? (pickedIcon || fromStart(photoSrc) ? null : undefined) : undefined;
  const showsPhoto = usedPhoto !== null && Boolean(usedPhoto ?? photoSrc);
  const leadingIcon: Leading | string | undefined = used ? (picked?.photoSrc ? undefined : pickedIcon ?? (fromStart(leading) ? undefined : leading)) : leading;
  return {
    key, ownsChoice, picksSelect, select, ownsToggle, ownsClear, ids, usedItems, selectionCount: count, picked, labelFrom,
    /** The picked item's photo, shown instead of `photoSrc` (`src={usedPhoto ?? photoSrc}`, the form Studio's part
     *  props read as passed through); undefined: the chip's own. */
    usedPhoto: usedPhoto ?? undefined,
    showsPhoto,
    leadingIcon,
  };
}

/** The choice after an item is picked from the chip's own list. */
export function chipPickedIds({ ids, id, multiple, picksSelect, select }: { ids: string[]; id: string; multiple: boolean; picksSelect: boolean; select: boolean }): string[] {
  // A filter chip's one value picked again clears it (the apps' `x === item.id ? null : item.id`); a period stays.
  const again = picksSelect && select && ids.length === 1 && ids[0] === id;
  return multiple ? (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]) : again ? [] : [id];
}

/**
 * Anything that makes pressing the chip do something: a handler, a selection (a toggle, even while off), a submit, or
 * ARIA state the caller manages (an external sheet it opens). A Number-only chip with none of it is a count (a span).
 */
export function chipPressable({ handlers, type, selection, ariaPressed, ariaHaspopup, ariaExpanded }: {
  /** A press handler (click, key, pointer, mouse), onClearSelection, `form` or `formAction` is set. */
  handlers: boolean;
  type: string;
  /** `selected`, the deprecated `select` or `defaultSelected` is set (a toggle, even while off). */
  selection: boolean;
  ariaPressed: unknown;
  ariaHaspopup: unknown;
  ariaExpanded: unknown;
}): boolean {
  return handlers || type !== "button" || selection || ariaPressed !== undefined || ariaHaspopup !== undefined || ariaExpanded !== undefined;
}

/** The Leading-Photo Avatar's size per Figma: XSmall → 2XSmall 20, Small → XSmall 24, Medium → Small 32. */
export function chipPhotoSize(size: ChipSize): "2xsmall" | "xsmall" | "small" {
  const key = chipSizeKey(size);
  return key === "xsmall" ? "2xsmall" : key === "medium" ? "small" : "xsmall";
}

/**
 * What the chip renders for its props: the resolved theme, level and size, which trailing part it draws, the count in
 * its name and the button's ARIA and data attributes.
 */
export function chipModel<HasPopup, Expanded>({
  variant, size: sizeProp, level: levelProp, state, select, hasLeading, showsPhoto, theme, hasTrailing, dropdown, selectionMode,
  selectionCount, counter, canClear, canOpenPopover, isPopoverOpen, asSheet, ownName, labelText, role, ariaHaspopup, ariaExpanded, labels,
}: {
  variant: ChipVariant;
  size: ChipSize;
  level: ChipLevel;
  state: ChipState;
  select: boolean;
  /** A leading icon or photo is drawn. */
  hasLeading: boolean;
  showsPhoto: boolean;
  theme: ChipTheme | undefined;
  /** A `trailing` icon or node replaces the chevron and the close affordance. */
  hasTrailing: boolean;
  dropdown: boolean | undefined;
  selectionMode: ChipSelectionMode | undefined;
  selectionCount: number | undefined;
  counter: number | string | undefined | null;
  /** A clear handler is there (the chip's own, or onClearSelection). */
  canClear: boolean;
  canOpenPopover: boolean;
  isPopoverOpen: boolean;
  asSheet: boolean;
  /** `aria-label` or `aria-labelledby` is given. */
  ownName: boolean;
  /** The label's text (null for a node). */
  labelText: string | null;
  /** The caller's `role`, `aria-haspopup` and `aria-expanded` (a chip that opens nothing of its own keeps them). */
  role: unknown;
  ariaHaspopup: HasPopup;
  ariaExpanded: Expanded;
  labels: ZenLabels;
}) {
  const isNumberOnly = variant === "number-only";
  const size = chipSizeKey(sizeProp);
  // Padding follows the rendered leading slot, including callers that omit Theme.
  const resolvedTheme: ChipTheme = hasLeading && !isNumberOnly ? (showsPhoto || theme === "leading-photo" ? "leading-photo" : "leading-icon") : "text-only";
  const showDropdown = !isNumberOnly && !select && !hasTrailing && (dropdown ?? variant === "advanced");
  // The Advanced set owns the removable trailing primitive. Normal's Select axis only changes its selected styling; it
  // does not add a close icon.
  const showRemove = variant === "advanced" && select && !hasTrailing;
  // The Figma Multiple trailing primitive is Badge/Counter: its label is always numeric.
  const multipleCount = typeof selectionCount === "number" && Number.isFinite(selectionCount) ? Math.max(0, Math.trunc(selectionCount)) : 0;
  const showMultiple = selectionMode === "multiple" && select && multipleCount > 1;
  // A shown count is part of the chip's name, after a comma: "Filters, 2 applied" (Advanced counter or the Multiple
  // count), "Unread, 4" (a Normal chip's counter). The badges themselves are aria-hidden, so the name never runs the
  // digits into the label ("Filters2"). Text labels get an exact aria-label; any other label gets a hidden suffix.
  const counterShown = !isNumberOnly && counter !== undefined && counter !== null && counter !== "";
  const shownCount = counterShown ? counter : showMultiple ? multipleCount : undefined;
  const countName = shownCount === undefined || shownCount === null ? null : variant === "advanced" || !counterShown ? labels.appliedCount(shownCount) : String(shownCount);
  const countLabel = countName && !ownName && labelText ? `${labelText}, ${countName}` : undefined;
  const countSuffix = countName && !ownName && !labelText ? `, ${countName}` : null;
  // "overlay" is the default overlay level; Advanced chips have no Primary (Figma Chip/Advanced).
  const level = levelProp === "overlay" ? "black-overlay" : levelProp;
  const resolvedLevel = variant === "advanced" && !level.endsWith("overlay") ? "secondary" : level;
  return {
    size, resolvedTheme, resolvedLevel, showDropdown, showRemove, multipleCount, showMultiple, countLabel, countSuffix,
    /** The Advanced Counter badge (a Normal chip's too). */
    showCounter: !isNumberOnly && counter !== undefined,
    chevron: isPopoverOpen || state === "press" ? "icon-chevron-up-line" as const : "icon-chevron-down-line" as const,
    labelClass: `zen-chip__label ${typographyStyles[state === "placeholder" ? "Body/Base/Medium" : "Body/Base/Bold"]}`,
    valueClass: `zen-chip__value ${typographyStyles["Body/Base/Bold"]}`,
    slotClass: ["zen-chip__slot", resolvedTheme === "leading-photo" ? "zen-chip__photo" : ""].filter(Boolean).join(" "),
    /** The button's own attributes (they win over the caller's). */
    button: {
      "aria-haspopup": canOpenPopover ? (asSheet ? "dialog" as const : "listbox" as const) : ariaHaspopup,
      "aria-expanded": canOpenPopover ? isPopoverOpen : ariaExpanded,
      "aria-pressed": !canOpenPopover && variant !== "advanced" && role !== "radio" ? select : undefined,
      "aria-keyshortcuts": select && canClear ? "Delete Backspace" : undefined,
      "data-level": resolvedLevel,
      "data-open": isPopoverOpen ? "true" : "false",
      "data-select": select ? "true" : "false",
      "data-size": size,
      "data-state": isPopoverOpen && canOpenPopover ? "press" : state,
      "data-tone": resolvedTheme,
      "data-variant": variant,
    },
    /** A static Number-only count (a span) draws the chip's Default state. */
    count: {
      "data-level": resolvedLevel,
      "data-select": "false",
      "data-size": size,
      "data-state": state,
      "data-static": "true",
      "data-tone": resolvedTheme,
      "data-variant": variant,
    },
  };
}

/**
 * A key on the focused chip: Delete / Backspace clear a selection that can be cleared; Escape closes its open list; ↓
 * opens it. Null: the key is not the chip's.
 */
export function chipKeyAction(key: string, { select, canClear, canOpenPopover, isPopoverOpen }: { select: boolean; canClear: boolean; canOpenPopover: boolean; isPopoverOpen: boolean }): "clear" | "close" | "open" | null {
  if ((key === "Delete" || key === "Backspace") && select && canClear) return "clear";
  if (!canOpenPopover) return null;
  if (key === "Escape" && isPopoverOpen) return "close";
  if (key === "ArrowDown" && !isPopoverOpen) return "open";
  return null;
}

/** The phone sheet's rows: the items whose text label holds the query (lower case, trimmed; "" keeps them all). */
export function chipSheetItems<Item extends { label?: unknown }>(items: Item[], query: string): Item[] {
  return query ? items.filter((item) => (chipText(item.label) ?? "").toLowerCase().includes(query)) : items;
}
