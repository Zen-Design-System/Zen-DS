import { resolveAnchoredAlign, resolveAnchoredSide } from "../Popover/model";

/*
 * Menu's framework-free part (the web core, src/core): the surface's placement against its trigger, the entries opened up,
 * the menu keys and typeahead, the trigger's name. React's Menu and the Vue port's draw from it. DOM helpers only.
 */

/** A row of the popover (Popover/Item) or of the phone's sheet (Sheet-Actions/Item). */
export const MENU_ITEM = ":is(.zen-popover__item, .zen-bottom-sheet__item)";

/** The enabled rows of a menu's list, in order. */
export const enabledMenuItems = (list: HTMLElement | null | undefined) => Array.from(list?.querySelectorAll<HTMLButtonElement>(`${MENU_ITEM}:not(:disabled)`) ?? []);

/** A generated id as an id fragment (React's «r1» / _r_1_, Vue's v-0). */
export const menuIdFrom = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, "");

type MenuSeparatorShape = { type: "separator"; id?: string };
type MenuGroupShape<I> = { type: "group"; id?: string; label: string; items: Array<I | MenuSeparatorShape> };

/** The items of `entries`, groups opened up and separators left out. */
export function flatMenuItems<I extends { type?: "item" }>(entries: Array<I | MenuSeparatorShape | MenuGroupShape<I>>): I[] {
  return entries.flatMap((entry) => (entry.type === "separator" ? [] : entry.type === "group" ? flatMenuItems<I>((entry as MenuGroupShape<I>).items) : [entry as I]));
}

/** The trigger's accessible name (aria-label, aria-labelledby or its text): the sheet's title when the Menu has no aria-label. */
export function menuTriggerName(element: HTMLElement | null | undefined): string {
  if (!element) return "";
  const label = element.getAttribute("aria-label");
  if (label) return label.trim();
  const by = element.getAttribute("aria-labelledby");
  const text = by ? by.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ") : element.textContent;
  return (text ?? "").trim();
}

/** Where a key moves focus among the enabled items (`current` -1: none focused), or null for another key: ↓ and ↑ wrap. */
export function menuKeyTarget(key: string, current: number, count: number): number | null {
  const last = count - 1;
  switch (key) {
    case "ArrowDown": return current < 0 || current === last ? 0 : current + 1;
    case "ArrowUp": return current <= 0 ? last : current - 1;
    case "Home": return 0;
    case "End": return last;
    default: return null;
  }
}

/** A printable key that searches by typing (not Space, no Ctrl, ⌘ or Alt). */
export const isMenuTypeaheadKey = (event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }) =>
  event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey;

/** What has been typed so far, cleared 500ms after the last key. */
export type MenuTypeahead = { text: string; timer?: number };

/** A row's label as typeahead reads it. */
const menuItemLabel = (option: HTMLElement) => (option.querySelector(".zen-popover__item-label, .zen-bottom-sheet__item-label")?.textContent ?? option.textContent ?? "").trim().toLowerCase();

/**
 * Typeahead: printable characters move to the next item whose label starts with what was typed (within 500ms); pressing
 * one letter repeatedly cycles through the items that start with it. Returns the index to focus, or -1 for no match.
 */
export function menuTypeaheadIndex(state: MenuTypeahead, key: string, options: HTMLElement[], current: number): number {
  window.clearTimeout(state.timer);
  state.text += key.toLowerCase();
  state.timer = window.setTimeout(() => { state.text = ""; }, 500);
  const repeated = [...state.text].every((char) => char === state.text[0]);
  const query = repeated ? state.text[0] : state.text;
  const start = repeated ? current + 1 : Math.max(current, 0);
  for (let step = 0; step < options.length; step += 1) {
    const index = (start + step) % options.length;
    if (menuItemLabel(options[index]).startsWith(query)) return index;
  }
  return -1;
}

/** Offsets of the placed menu surface (px numbers or "auto"). */
export type MenuPlacementStyle = { top: number | "auto"; bottom: number | "auto"; left: number | "auto"; right: number | "auto" };
export type MenuPlacement = { side: "bottom" | "top"; style?: MenuPlacementStyle };

const MENU_GAP = 4; // Spacing/Gap/2XSmall between the trigger and the surface
const MENU_MARGIN = 8; // room kept to the edge of the visible area

/** Two placements that draw the same. */
export const sameMenuPlacement = (current: MenuPlacement, next: MenuPlacement) =>
  current.side === next.side && current.style?.top === next.style?.top && current.style?.bottom === next.style?.bottom && current.style?.left === next.style?.left && current.style?.right === next.style?.right;

/**
 * Places the open, absolutely positioned surface against the trigger until the returned cleanup runs: 4px below it, or
 * above when there is less room below; lined up with its start edge, or its end edge when the start would overflow (and
 * the other way round for `end`). Like watchAnchoredPlacement, plus a container that is scaled (a device frame with
 * `transform: scale()`): offsets are computed in the container's own, unscaled pixels and its
 * `--zen-safe-area-top/-bottom` are kept clear. While open it keeps the side and edge it took until they would cut it off
 * (resolveAnchoredSide). `apply` receives each placement; `flush` wraps the updates that arrive outside the framework
 * (React: flushSync), the first measure runs at once.
 */
export function watchMenuPlacement(
  surface: HTMLElement,
  trigger: () => HTMLElement | null | undefined,
  align: "start" | "end",
  apply: (placement: MenuPlacement) => void,
  flush: (run: () => void) => void = (run) => run(),
): () => void {
  let lastSide: MenuPlacement["side"] | null = null;
  let lastEnd: boolean | null = null;
  const update = () => {
    const anchor = trigger();
    const container = surface.offsetParent as HTMLElement | null;
    if (!anchor || !container) return;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    // A portalled surface with no positioned ancestor resolves top/bottom against the initial containing block:
    // viewport-sized and pinned to the top of the document.
    const icb = (container === document.body || container === document.documentElement) && getComputedStyle(container).position === "static";
    const frame = container.getBoundingClientRect();
    const scale = icb ? 1 : frame.width / container.offsetWidth || 1;
    // Viewport position of the containing block's padding-box origin (a scrolled container moves its content, and with it the surface).
    const originX = icb ? -window.scrollX : frame.left + (container.clientLeft - container.scrollLeft) * scale;
    const originY = icb ? -window.scrollY : frame.top + (container.clientTop - container.scrollTop) * scale;
    const containerWidth = icb ? viewportWidth : container.clientWidth;
    const containerHeight = icb ? viewportHeight : container.clientHeight;
    const safe = (name: string) => (icb ? 0 : (parseFloat(getComputedStyle(container).getPropertyValue(name)) || 0) * scale);
    const bounds = icb
      ? { top: 0, left: 0, right: viewportWidth, bottom: viewportHeight }
      : { top: Math.max(0, frame.top + safe("--zen-safe-area-top")), left: Math.max(0, frame.left), right: Math.min(viewportWidth, frame.right), bottom: Math.min(viewportHeight, frame.bottom - safe("--zen-safe-area-bottom")) };
    const box = anchor.getBoundingClientRect();
    const width = surface.offsetWidth * scale;
    const height = surface.offsetHeight * scale;
    const gap = MENU_GAP * scale;
    const margin = MENU_MARGIN * scale;
    const below = bounds.bottom - box.bottom - gap - margin;
    const above = box.top - bounds.top - gap - margin;
    const side = resolveAnchoredSide(lastSide, below, above, height);
    const fitsStart = box.left + width <= bounds.right - margin;
    const fitsEnd = box.right - width >= bounds.left + margin;
    const end = resolveAnchoredAlign(lastEnd === null ? null : lastEnd ? "end" : "start", align, fitsStart, fitsEnd) === "end";
    lastSide = side;
    lastEnd = end;
    const x = (value: number) => (value - originX) / scale;
    const y = (value: number) => (value - originY) / scale;
    // Its edge does not fit (a wide menu near a phone's edge, or a trigger that scrolled while open): shifted into the
    // bounds from that edge, `margin` from each side, as Popover's clampAnchoredLeft does; it opened at x −51 on a 390px
    // window before (2026-10-02).
    const shifted = !(end ? fitsEnd : fitsStart) ? Math.max(bounds.left + margin, Math.min(end ? box.right - width : box.left, bounds.right - margin - width)) : null;
    apply({
      side,
      style: {
        top: side === "bottom" ? y(box.bottom + gap) : "auto",
        bottom: side === "top" ? containerHeight - y(box.top - gap) : "auto",
        left: shifted !== null ? x(shifted) : end ? "auto" : x(box.left),
        right: shifted !== null ? "auto" : end ? containerWidth - x(box.right) : "auto",
      },
    });
  };
  update();
  // Outside the framework's own events: flush before the frame paints so the portalled menu never trails its trigger.
  const sync = () => flush(update);
  const observer = new ResizeObserver(sync);
  observer.observe(surface);
  window.addEventListener("resize", sync);
  window.addEventListener("scroll", sync, true);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", sync);
    window.removeEventListener("scroll", sync, true);
  };
}
