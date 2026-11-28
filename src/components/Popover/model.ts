import { visibleBounds } from "../_shared/layer-space";

/*
 * Popover's framework-free part (the web core, src/core): where an anchored surface goes (side, edge, offsets), one open
 * popover at a time, what an item row renders for its props, the option keys and the search filter. React's Popover,
 * useAnchoredPosition, useExclusivePopover and Menu, and the Vue port's, all draw from it. DOM helpers only (measuring,
 * focus targets); nothing here imports React.
 */

export type AnchoredSide = "bottom" | "top";
export type AnchoredAlign = "start" | "end";

export interface AnchoredPositionOptions {
  /** The box to attach to. Defaults to the enclosing Input control (`.zen-input__control`) when the
   * surface lives inside one, otherwise the surface's containing block (offsetParent). */
  anchor?: () => HTMLElement | null | undefined;
  /** Distance between the anchor box and the surface (Spacing/Gap/2XSmall = 4). */
  gap?: number;
  /** Preferred horizontal edge; the other one on opening when only that fits. When its edge does not fit (neither does on
   * opening, or the anchor moved while open), the surface is shifted into the visible bounds instead (clampAnchoredLeft)
   * and the returned `align` only records the edge it came from. */
  align?: AnchoredAlign;
  /** Also write the anchor box's width (layout px) to the placement style as `--zen-anchor-width`, kept in step while the
   * anchor resizes, for a surface sized from its anchor (Popover `width="fill"` / `"hug"`). */
  trackAnchorWidth?: boolean;
  /** Cover the anchor instead of attaching `gap` px beside it: below, the surface's top edge on the anchor's top edge;
   * flipped above, its bottom edge on the anchor's bottom edge (Figma Input/Autocomplete-Field Focused draws its list
   * over the Add slot). */
  cover?: boolean;
}

/** Offsets of a placed surface (px numbers or "auto"), plus `--zen-anchor-width` when it tracks its anchor's width. */
export type AnchoredStyle = { top: number | "auto"; bottom: number | "auto"; left: number | "auto"; right: number | "auto"; "--zen-anchor-width"?: string };
export type AnchoredPlacement = { side: AnchoredSide; align: AnchoredAlign; style?: AnchoredStyle };

const VIEWPORT_MARGIN = 8;
const ANCHOR_WIDTH = "--zen-anchor-width";

/**
 * The side an open surface takes. It keeps the side it is on while it still fits there (or while the other side has no
 * room either), so scrolling never flips it back and forth: it moves only when it would be cut off and the other side has
 * room, as CSS anchor positioning keeps its last successful fallback. Without a previous side: below when it fits, above
 * when only that fits. When neither fits in view, `reachable` (the sides with room inside the clipping ancestors alone)
 * picks the side the page can scroll into view over one a clipping frame cuts off for good: a chip at the top of a phone
 * preview scrolled to the window's bottom edge flipped its menu above the phone, out of sight (2026-10-20). Else the side
 * with more room.
 */
export function resolveAnchoredSide(previous: AnchoredSide | null, below: number, above: number, height: number, reachable?: Record<AnchoredSide, boolean>): AnchoredSide {
  const fits: Record<AnchoredSide, boolean> = { bottom: below >= height, top: above >= height };
  if (previous && (fits[previous] || !fits[previous === "bottom" ? "top" : "bottom"])) return previous;
  if (fits.bottom) return "bottom";
  if (fits.top) return "top";
  if (reachable && reachable.bottom !== reachable.top) return reachable.bottom ? "bottom" : "top";
  return below >= above ? "bottom" : "top";
}

/** The horizontal edge: the preferred edge on opening, the other one when only that fits. While open it keeps the edge it
 * opened on; when that edge no longer fits, the surface is shifted into view from it (clampAnchoredLeft) rather than
 * flipped. A flip moved a surface pinned at one margin to the other edge's spot at once, a 64–96px jump as its anchor
 * scrolled past (2026-10-24); shifted, it stays at the margin until the anchor brings it back. */
export function resolveAnchoredAlign(previous: AnchoredAlign | null, preferred: AnchoredAlign, fitsStart: boolean, fitsEnd: boolean): AnchoredAlign {
  if (previous) return previous;
  return preferred === "end" ? (fitsEnd || !fitsStart ? "end" : "start") : (fitsStart || !fitsEnd ? "start" : "end");
}

/** The left edge (viewport x) of a surface that fits on neither edge of its anchor: shifted into the visible bounds,
 * VIEWPORT_MARGIN from each side, and pinned to the left margin when it is wider than them. Without it a 310px chat
 * Reaction-Bar opened from x 254 ran off a 390px phone (2026-10-02). */
export function clampAnchoredLeft(left: number, width: number, boundsLeft: number, boundsRight: number): number {
  return Math.max(boundsLeft + VIEWPORT_MARGIN, Math.min(left, boundsRight - VIEWPORT_MARGIN - width));
}

/** Two placements that draw the same (a framework keeps its current state then, so nothing re-renders). */
export function sameAnchoredPlacement(current: AnchoredPlacement, next: AnchoredPlacement): boolean {
  return current.side === next.side && current.align === next.align
    && current.style?.top === next.style?.top && current.style?.bottom === next.style?.bottom
    && current.style?.left === next.style?.left && current.style?.right === next.style?.right
    && current.style?.[ANCHOR_WIDTH] === next.style?.[ANCHOR_WIDTH];
}

/**
 * Places an open, absolutely positioned surface (Popover, Date Picker) against its anchor box and keeps it there until the
 * returned cleanup runs: below it, `gap` px away, or above it when there is not enough room below and more room above.
 * Horizontally it aligns to the anchor's start edge, or its end edge when only that fits on opening, and is shifted into
 * view when its edge does not fit (clampAnchoredLeft; resolveAnchoredAlign keeps the edge while open). It re-measures on
 * scroll, resize and when the surface changes size, and keeps the side it opened on until that side would cut it off
 * (resolveAnchoredSide). Surfaces that are not `position: absolute` (inline pickers, Bunk-Action bars) are left alone.
 * `apply` receives each placement; `flush` wraps the updates that arrive outside the framework (scroll, resize, observers)
 * so they land before the frame paints (React: flushSync). The first measure runs at once, unwrapped.
 */
export function watchAnchoredPlacement(
  surface: HTMLElement,
  { anchor, gap = 4, align = "start", trackAnchorWidth = false, cover = false }: AnchoredPositionOptions,
  apply: (placement: AnchoredPlacement) => void,
  flush: (run: () => void) => void = (run) => run(),
): () => void {
  // Each opening decides its side afresh; while open, the side and edge it took are kept (see resolveAnchoredSide).
  let lastSide: AnchoredSide | null = null;
  let lastAlign: AnchoredAlign | null = null;
  let watchedAnchor: HTMLElement | null = null;
  let anchorWidth: string | undefined;
  let anchorFrame = 0;
  // Re-measures the anchor a frame later, outside any ResizeObserver callback (see the surface observer below).
  const remeasureAnchor = () => { cancelAnimationFrame(anchorFrame); anchorFrame = requestAnimationFrame(() => flush(() => update())); };
  // `measureAnchor` false: keep the anchor width already written (a call from the surface's own ResizeObserver).
  const update = (measureAnchor = true) => {
    if (getComputedStyle(surface).position !== "absolute") return;
    const container = surface.offsetParent as HTMLElement | null;
    if (!container) return;
    const target = anchor?.() ?? surface.parentElement?.closest<HTMLElement>(".zen-input__control") ?? container;
    // A surface sized from its anchor follows the anchor's own resizes too (a field that grows with its column).
    if (anchorObserver && target !== watchedAnchor) {
      if (watchedAnchor) anchorObserver.unobserve(watchedAnchor);
      anchorObserver.observe(target);
      watchedAnchor = target;
    }
    const box = target.getBoundingClientRect();
    const frame = container.getBoundingClientRect();
    // Absolute offsets are measured from the containing block's padding box. A portalled surface (ZenPortal) often has
    // no positioned ancestor: offsetParent is then a static <body>, but CSS resolves top/bottom against the initial
    // containing block — viewport-sized and pinned to the top of the document — so a flipped (bottom-based) surface
    // measured from the body's full height flew thousands of pixels off screen.
    const icb = (container === document.body || container === document.documentElement) && getComputedStyle(container).position === "static";
    // A transform-scaled container (a device preview, a Zen Studio frame at its zoom): the rects are viewport px, the
    // offsets are written in the container's own px, so both sides go through `scale` (as Menu's placement does).
    const scale = icb ? 1 : frame.width / container.offsetWidth || 1;
    const originTop = icb ? -window.scrollY : frame.top + container.clientTop * scale;
    const originLeft = icb ? -window.scrollX : frame.left + container.clientLeft * scale;
    const originBottom = originTop + (icb ? document.documentElement.clientHeight : container.clientHeight * scale);
    const originRight = originLeft + (icb ? document.documentElement.clientWidth : container.clientWidth * scale);
    const bounds = visibleBounds(container);
    const height = surface.offsetHeight * scale;
    const width = surface.offsetWidth * scale;
    // Covering, the surface starts at the anchor's own edge (its top below, its bottom above), with no gap.
    const startBelow = cover ? box.top : box.bottom + gap * scale;
    const endAbove = cover ? box.bottom : box.top - gap * scale;
    const below = bounds.bottom - startBelow - VIEWPORT_MARGIN;
    const above = endAbove - bounds.top - VIEWPORT_MARGIN;
    const clip = visibleBounds(container, { viewport: false });
    const reachable = { bottom: clip.bottom - startBelow - VIEWPORT_MARGIN >= height, top: endAbove - clip.top - VIEWPORT_MARGIN >= height };
    const side = resolveAnchoredSide(lastSide, below, above, height, reachable);
    const fitsStart = box.left + width <= bounds.right - VIEWPORT_MARGIN;
    const fitsEnd = box.right - width >= bounds.left + VIEWPORT_MARGIN;
    const resolvedAlign = resolveAnchoredAlign(lastAlign, align, fitsStart, fitsEnd);
    lastSide = side;
    lastAlign = resolvedAlign;
    if (trackAnchorWidth) {
      // offsetWidth is layout px, so the width is right inside a transform-scaled frame too.
      const measured = `${target.offsetWidth}px`;
      if (measureAnchor || anchorWidth === undefined) anchorWidth = measured;
      else if (measured !== anchorWidth) remeasureAnchor();
    }
    // Its edge does not fit (wider than the room on that side of its anchor): shifted into view from that edge.
    const shifted = (resolvedAlign === "start" ? fitsStart : fitsEnd)
      ? null
      : clampAnchoredLeft(resolvedAlign === "start" ? box.left : box.right - width, width, bounds.left, bounds.right);
    const style: AnchoredStyle = {
      top: side === "bottom" ? (startBelow - originTop) / scale : "auto",
      bottom: side === "top" ? (originBottom - endAbove) / scale : "auto",
      left: shifted !== null ? (shifted - originLeft) / scale : resolvedAlign === "start" ? (box.left - originLeft) / scale : "auto",
      right: shifted === null && resolvedAlign === "end" ? (originRight - box.right) / scale : "auto",
      ...(anchorWidth ? { [ANCHOR_WIDTH]: anchorWidth } : null),
    };
    apply({ side, align: resolvedAlign, style });
  };
  // Scroll and resize events arrive outside the framework: flush the new placement before the frame paints, or a
  // portalled surface trails its anchor by a frame while a panel scrolls.
  const sync = () => flush(() => update());
  // Inside a ResizeObserver callback the surface must not change size: a resize there is a loop the browser reports
  // ("ResizeObserver loop completed with undelivered notifications"). So the surface's own observer only moves it, and
  // a new anchor width (from the anchor's observer, or one the surface's observer notices) lands a frame later.
  const observer = new ResizeObserver(() => flush(() => update(false)));
  const anchorObserver = trackAnchorWidth ? new ResizeObserver(remeasureAnchor) : null;
  update();
  observer.observe(surface);
  window.addEventListener("resize", sync);
  window.addEventListener("scroll", sync, true);
  return () => {
    observer.disconnect();
    anchorObserver?.disconnect();
    cancelAnimationFrame(anchorFrame);
    window.removeEventListener("resize", sync);
    window.removeEventListener("scroll", sync, true);
  };
}

/* ── One popover at a time ─────────────────────────────────────────────────────────────────────────────────────────── */

/** An open, closable popover: how to close it and its surface. */
export type OpenPopover = { close: () => void; root: () => HTMLElement | null };
const openPopovers = new Set<OpenPopover>();

/**
 * One popover at a time: registers `self` as open and closes any popover open for another object (Popover, Menu,
 * DatePicker and any custom popup). A popover opened from inside another one — its trigger or its own surface (`mine`)
 * sits within the open popover — is nested, so the parent stays open. Returns the release, for when `self` closes.
 */
export function claimExclusivePopover(self: OpenPopover, mine: HTMLElement[]): () => void {
  for (const other of [...openPopovers]) {
    const otherRoot = other.root();
    // Nested: this popover's trigger or surface lives inside the other popover — keep the parent open.
    if (otherRoot && mine.some((node) => otherRoot.contains(node))) continue;
    other.close();
    openPopovers.delete(other);
  }
  openPopovers.add(self);
  return () => { openPopovers.delete(self); };
}

/* ── Item rows ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** Figma .Primitives/Popover/Item/Content variants. */
export type PopoverItemTheme = "icon" | "text-only" | "photo-small" | "photo-big" | "avatar-small" | "avatar-big" | "dock-icon" | "badge";
/** Figma Function variant (Manual-Add-New composition). */
export type PopoverItemFunction = "default" | "manual-add-new";
export type PopoverItemControl = "check" | "checkbox";
export type PopoverItemRole = "option" | "menuitem" | "menuitemcheckbox" | "menuitemradio";

/**
 * What a Popover/Item row draws for its props: its Content theme (from the photo or the leading slot when unset), what
 * leads it (`avatar` and `photo` are drawn from `photoSrc`, `custom` is the leading slot), whether the Medium Solid Badge
 * carries the label (Theme=Badge, Function=Default) and the Figma-sized Avatar for the avatar themes.
 */
export function popoverItemModel({ theme, fn, photoSrc, hasCustomLeading }: { theme?: PopoverItemTheme; fn?: PopoverItemFunction; photoSrc?: string; hasCustomLeading: boolean }) {
  const resolvedFunction = fn ?? "default";
  const resolvedTheme: PopoverItemTheme = theme ?? (photoSrc ? "avatar-small" : hasCustomLeading ? "icon" : "text-only");
  const badgeContent = resolvedTheme === "badge" && resolvedFunction === "default";
  const leading: "none" | "avatar" | "photo" | "custom" = badgeContent ? "none"
    : photoSrc && (resolvedTheme === "avatar-small" || resolvedTheme === "avatar-big") ? "avatar"
      : photoSrc && (resolvedTheme === "photo-small" || resolvedTheme === "photo-big") ? "photo"
        : "custom";
  // Figma .Primitives/Popover/Item/Content (829:20006): Avatar Small = Avatar Size=Small (32px), Avatar Big = Medium (40px).
  return { theme: resolvedTheme, fn: resolvedFunction, badgeContent, leading, avatarSize: resolvedTheme === "avatar-big" ? "medium" as const : "small" as const };
}

/** The row's own attributes: its role and selection state, the parts it draws, its Figma variants. */
export function popoverItemAttributes({ itemRole, selected, disabled, control, theme, fn, state, hasLeading, hasTrailing, hasCaption }: {
  itemRole: PopoverItemRole; selected?: boolean; disabled?: boolean; control: PopoverItemControl; theme: PopoverItemTheme; fn: PopoverItemFunction;
  state?: "default" | "hover"; hasLeading: boolean; hasTrailing: boolean; hasCaption: boolean;
}) {
  return {
    type: "button" as const,
    role: itemRole,
    "aria-selected": itemRole === "option" ? selected || undefined : undefined,
    "aria-checked": itemRole === "menuitemcheckbox" || itemRole === "menuitemradio" ? Boolean(selected) : undefined,
    disabled,
    "data-control": control,
    "data-has-leading": hasLeading ? "true" : "false",
    "data-has-trailing": hasTrailing ? "true" : "false",
    "data-has-caption": hasCaption ? "true" : "false",
    "data-tone": theme,
    "data-function": fn,
    "data-state": state === "hover" ? "hover" : undefined,
  };
}

/** A row shows the Single-Selected fill and check only as a `check` row; a `checkbox` row shows its Checkbox/Mark. */
export const popoverItemShowsCheck = (selected: boolean | undefined, control: PopoverItemControl) => Boolean(selected) && control === "check";

/* ── The surface ───────────────────────────────────────────────────────────────────────────────────────────────────── */

export type PopoverWidthMode = "fill" | "hug" | "fixed";

/** `width` as the surface's data-width: `"fill"`, `"hug"`, `"fixed"` for a finite number, else none (Fixed 240). */
export function popoverWidthMode(width: unknown): PopoverWidthMode | undefined {
  return width === "fill" || width === "hug" ? width : typeof width === "number" && Number.isFinite(width) ? "fixed" : undefined;
}

/** The width variables the surface writes beside its placement (before the caller's own style). */
export function popoverWidthStyle(mode: PopoverWidthMode | undefined, width: unknown, maxWidth: number | undefined): Record<string, string> {
  return {
    ...(mode === "fixed" ? { "--zen-popover-width": `${width}px` } : null),
    ...(mode && typeof maxWidth === "number" ? { "--zen-popover-max-width": `${maxWidth}px` } : null),
  };
}

/** The label names the listbox, so it always gets an id: the popover's own id, else one made from a generated id. */
export const popoverLabelId = (id: string | undefined, generated: string) => `${id ?? `zen-popover-${generated.replace(/:/g, "")}`}-label`;

/** The text an item is searched by: its label when that is text, else nothing. */
export const popoverItemText = (label: unknown) => (typeof label === "string" || typeof label === "number" ? String(label) : "");

/** Uncontrolled search filters the items by their text label (`query` already trimmed and lowercased). */
export function filterPopoverItems<T extends { label?: unknown }>(items: T[] | undefined, query: string): T[] | undefined {
  return query && items ? items.filter((item) => popoverItemText(item.label).toLowerCase().includes(query)) : items;
}

/** Popover/Manual-Add-New: the options that match the query, and whether the typed value is new (the create row). */
export function manualAddNewModel<T extends { label?: unknown }>(items: T[], query: string) {
  const normalized = query.trim().toLowerCase();
  const visible = normalized ? items.filter((item) => popoverItemText(item.label).toLowerCase().includes(normalized)) : items;
  const exists = items.some((item) => popoverItemText(item.label).trim().toLowerCase() === normalized);
  return { normalized, visible, exists, create: Boolean(normalized) && !exists };
}

/* ── Keys and focus ────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The rows the option keys move through. */
export const POPOVER_OPTION = ".zen-popover__item:not(:disabled)";
const POPOVER_SEARCH_INPUT = ".zen-popover__search input";

/** The keys that move between options (the surface's keydown uses them up). */
export const isPopoverOptionKey = (key: string) => key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End";

/**
 * Where an option key moves focus among `count` enabled options from `current` (-1: none of them focused): Home and End
 * to the ends, ↓ one down (stopping at the last), ↑ one up (stopping at the first, or from it back to the search field,
 * -1, when there is one).
 */
export function popoverKeyTarget(key: string, current: number, count: number, search: boolean): number {
  const last = count - 1;
  return key === "Home" ? 0
    : key === "End" ? last
      : key === "ArrowDown" ? (current < 0 ? 0 : Math.min(current + 1, last))
        : current <= 0 ? (current === 0 && search ? -1 : 0) : current - 1;
}

/** Moves focus for an option key inside `root`; false when there is no option to move to (the key stays unused). */
export function movePopoverFocus(root: HTMLElement, key: string, search: boolean): boolean {
  const options = Array.from(root.querySelectorAll<HTMLElement>(POPOVER_OPTION));
  if (!options.length) return false;
  const next = popoverKeyTarget(key, options.indexOf(document.activeElement as HTMLElement), options.length, search);
  if (next === -1) root.querySelector<HTMLElement>(POPOVER_SEARCH_INPUT)?.focus();
  else options[next].focus();
  return true;
}

/** Where a keyboard-opened popover puts focus: the search field first, else the selected or first enabled option. */
export function popoverAutoFocusTarget(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>(POPOVER_SEARCH_INPUT)
    ?? root.querySelector<HTMLElement>(".zen-popover__item.is-selected:not(:disabled)")
    ?? root.querySelector<HTMLElement>(POPOVER_OPTION);
}

/** The search field's input inside the surface (the clear button gives focus back to it). */
export const popoverSearchInput = (root: HTMLElement | null | undefined) => root?.querySelector<HTMLInputElement>(POPOVER_SEARCH_INPUT) ?? null;

/** Where Escape returns focus: the trigger itself, or its first focusable descendant. */
export function popoverTriggerFocusTarget(anchor: HTMLElement | null | undefined): HTMLElement | null | undefined {
  const focusable = "button, a[href], input, [tabindex]";
  return anchor?.matches(focusable) ? anchor : anchor?.querySelector<HTMLElement>(focusable);
}
