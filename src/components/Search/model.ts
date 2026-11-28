import { scaleKey } from "../_shared/scale";

/*
 * Search's framework-free part (Code view P4): sizes, themes and shapes, and what the field and its filter affordance
 * render for a set of props. React's Search.tsx and Vue's Search read it.
 */

export const searchSizes = ["small", "medium"] as const;
export const searchThemes = ["default", "filter-icon", "filter-dropdown"] as const;
export const searchStates = ["default", "hover", "focused", "typing", "inputted"] as const;
/** Figma component sets: Search/Default and Search/Popover. */
export const searchVariants = ["default", "popover"] as const;
/** Figma Search/Default `Shape` (2026-10-17): Default (Corner-Radius/Input of the size) or Rounded (a pill). */
export const searchShapes = ["default", "rounded"] as const;

/** CSS / Figma key (the `data-size` value). */
export type SearchSizeKey = (typeof searchSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type SearchSize = "sm" | "md" | "small" | "medium";
export type SearchTheme = (typeof searchThemes)[number];
export type SearchState = (typeof searchStates)[number];
export type SearchVariant = (typeof searchVariants)[number];
export type SearchShape = (typeof searchShapes)[number];

/** The field's size: Search/Popover is always Small. */
export const searchSizeKey = (variant: SearchVariant, size: SearchSize): SearchSizeKey => (variant === "popover" ? "small" : scaleKey(size, searchSizes));

/** The field root's classes: Search/Popover, or the Rounded shape of Search/Default. */
export const searchClass = (variant: SearchVariant, shape: SearchShape, className?: string) =>
  ["zen-search", variant === "popover" ? "zen-search--popover" : shape === "rounded" ? "zen-search--rounded" : "", className].filter(Boolean).join(" ");

/** `aria-keyshortcuts` of the input: the ⌘/Ctrl shortcut that focuses it, else the caller's own. */
export const searchKeyShortcuts = (shortcut: string | undefined, disabled: boolean, own: string | undefined) =>
  shortcut && !disabled ? `Meta+${shortcut.toUpperCase()} Control+${shortcut.toUpperCase()}` : own;

/** Whether a keydown is the ⌘/Ctrl + shortcut that focuses the field. */
export const isSearchShortcut = (event: { metaKey: boolean; ctrlKey: boolean; key: string }, shortcut: string) =>
  (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === shortcut.toLowerCase();

/** The Filter-Dropdown affordance's name without options: "Filter: All" (the label only when it is text). */
export const searchFilterName = (filterActionLabel: string, filterLabel: unknown, hasOptions: boolean) =>
  hasOptions ? undefined : `${filterActionLabel}: ${typeof filterLabel === "string" ? filterLabel : ""}`.replace(/: $/, "");
