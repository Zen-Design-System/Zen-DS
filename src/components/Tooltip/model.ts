import { fixedLayerSpace, visibleBounds } from "../_shared/layer-space";
import { scaleKey } from "../_shared/scale";
import { typographyStyles } from "../../tokens/typography.generated";

/*
 * Tooltip's framework-free part (the web core, src/core): colours, sizes and placements, what the surface, the floating
 * tooltip and the icon tooltip's layer render, the hover delay, the warm window between tooltips, where an icon-only
 * control's tooltip goes, the edge shift and the trigger's description. React's Tooltip and useIconTooltip and the Vue
 * port's draw from it (tools/code-languages/vue-parity.mjs).
 */

export const tooltipColors = ["default", "accent", "white-overlay", "black-overlay"] as const;
export const tooltipSizes = ["medium", "small"] as const;
export const tooltipPlacements = ["top", "bottom", "left", "right"] as const;
export type TooltipColor = (typeof tooltipColors)[number];
/** CSS / Figma key (the `data-size` value). */
export type TooltipSizeKey = (typeof tooltipSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type TooltipSize = "md" | "sm" | "medium" | "small";
export type TooltipPlacement = (typeof tooltipPlacements)[number];

/** Zen rule: a tooltip opens after hovering its trigger for 1s; keyboard focus opens it at once; touch never does. */
export const TOOLTIP_HOVER_DELAY = 1000;
/** After a tooltip closes, the next one within this window opens without the delay (moving along a toolbar). */
const TOOLTIP_WARM_MS = 600;
let lastTooltipClosedAt = 0;
/** A tooltip just closed: the next hover within the warm window opens at once. */
export const markTooltipClosed = () => { lastTooltipClosedAt = Date.now(); };
/** How long a hover waits before opening: `delay`, or nothing right after another tooltip closed. */
export const hoverWait = (delay: number) => (Date.now() - lastTooltipClosedAt < TOOLTIP_WARM_MS ? 0 : delay);
/** Hiding fades out at XFast (tooltip.css): how long a closing tooltip stays mounted. */
export const TOOLTIP_EXIT_MS = 80;

/** The surface's size key from either spelling. */
export const tooltipSizeKey = (size: TooltipSize) => scaleKey(size, tooltipSizes);

/** The label inside every tooltip surface: Figma Simple-Label, Caption/Medium. */
export const tooltipLabelClass = `zen-tooltip__label ${typographyStyles["Caption/Medium"]}`;

/**
 * Figma Tooltip (1595:2220): what the surface's span renders for a colour, a size and whether it has its close X
 * (`closable`: Close=Yes).
 */
export function tooltipSurfaceAttributes({ color, size, closable }: { color: TooltipColor; size: TooltipSize; closable: boolean }) {
  return { "data-color": color, "data-size": tooltipSizeKey(size), "data-closable": closable ? "true" : undefined } as const;
}

/** The focused trigger's aria-describedby: its own ids, then the open tooltip's. */
export const tooltipDescribedBy = (own: string | undefined, id: string | undefined) => [own, id].filter(Boolean).join(" ") || undefined;

/**
 * What the floating surface of an open (or closing) Tooltip renders beside its trigger: a `note` when it holds its close
 * X, else a `tooltip`; `data-state="closing"` while it fades out; the edge shift as `--zen-tooltip-shift`.
 */
export function tooltipFloatingAttributes({ open, closable, placement, shift }: { open: boolean; closable: boolean; placement: TooltipPlacement; shift: number }) {
  return {
    role: closable ? "note" : "tooltip",
    "data-placement": placement,
    "data-state": open ? undefined : "closing",
    style: shift ? { "--zen-tooltip-shift": `${shift}px` } : undefined,
  } as const;
}

/**
 * The edge shift of a tooltip above or below its trigger (DOM: it measures). Centred on the trigger, near the edge of what
 * shows it (the viewport, or an ancestor that clips: a phone preview) it moves along so it stays whole, 4px in
 * (2026-10-15: "A tip on a phone" was cut off at the screen's edge). Measured without the shift it has (`shift`); px of
 * its own (a scaled frame draws them at its scale). 0 for a tooltip beside its trigger or not in the page.
 */
export function tooltipShift(surface: HTMLElement | null, placement: TooltipPlacement, shift: number): number {
  if (!surface?.parentElement || (placement !== "top" && placement !== "bottom")) return 0;
  const rect = surface.getBoundingClientRect();
  const scale = surface.offsetWidth > 0 ? rect.width / surface.offsetWidth : 1;
  const left = rect.left - shift * scale;
  const right = rect.right - shift * scale;
  const bounds = visibleBounds(surface.parentElement);
  const margin = 4;
  const dx = left < bounds.left + margin ? bounds.left + margin - left : right > bounds.right - margin ? bounds.right - margin - right : 0;
  return Math.round(dx / (scale || 1));
}

/** The control a Tooltip's anchor wraps (a Button, or one nested in a Box): focus goes back to it when the tooltip's X closes it. */
export function tooltipTrigger(anchor: HTMLElement | null): HTMLElement | undefined {
  return [...(anchor?.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])") ?? [])]
    .find((el) => !el.closest(".zen-tooltip--floating"));
}

/**
 * Focus on a control nested in the trigger (a Button inside a Box) opens the tooltip too: that control gets the
 * aria-describedby while it is open, as the wrapper it sits in has no role to carry it. Returns the undo, or nothing when
 * there is nothing to add (the tooltip's own X, or a control already described by it).
 */
export function describeFocusedTrigger(target: HTMLElement | null, id: string): (() => void) | undefined {
  // The close X of a closable tooltip sits inside the tooltip itself.
  if (!target || target.closest(".zen-tooltip--floating")) return undefined;
  const ids = (target.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean);
  if (ids.includes(id)) return undefined;
  target.setAttribute("aria-describedby", [...ids, id].join(" "));
  return () => {
    const rest = (target.getAttribute("aria-describedby") ?? "").split(" ").filter((part) => part && part !== id);
    if (rest.length) target.setAttribute("aria-describedby", rest.join(" "));
    else target.removeAttribute("aria-describedby");
  };
}

/** An icon tooltip shows its label unless the label is empty or false, or it sits inside an explicit Tooltip. */
export const iconTooltipEnabled = (label: unknown, insideTooltip: boolean) => !insideTooltip && label !== false && label !== undefined && label !== null && label !== "";

export type IconTooltipPosition = { top: number; left: number; side: "top" | "bottom" };

/**
 * Where an icon tooltip's fixed layer goes: centred over (or under) its anchor, 8px away, flipped and moved to stay
 * where it can be seen. Measured in viewport px; written in the layer's own px, which differ inside a scaled frame
 * (layer-space.ts).
 */
export function iconTooltipPosition(anchor: HTMLElement, layer: HTMLElement, placement: "top" | "bottom"): IconTooltipPosition {
  const space = fixedLayerSpace(layer.parentElement);
  const rect = anchor.getBoundingClientRect(), gap = 8 * space.scale, edge = 4;
  const width = layer.offsetWidth * space.scale, height = layer.offsetHeight * space.scale;
  // Where it can be seen: the viewport, or inside a fixed containing block the part of it nothing clips (a Zen Studio
  // frame clips its content: the tip flips and moves to stay inside, 2026-10-15).
  const bounds = space.block ? visibleBounds(space.block) : { top: 0, left: 0, right: document.documentElement.clientWidth, bottom: window.innerHeight };
  let side = placement;
  if (side === "top" && rect.top - height - gap < bounds.top + edge) side = "bottom";
  else if (side === "bottom" && rect.bottom + height + gap > bounds.bottom - edge) side = "top";
  const top = side === "top" ? rect.top - height - gap : rect.bottom + gap;
  const left = Math.min(Math.max(bounds.left + edge, rect.left + rect.width / 2 - width / 2), bounds.right - width - edge);
  return { top: (top - space.top) / space.scale, left: (left - space.left) / space.scale, side };
}

/**
 * Keeps an open icon tooltip at its anchor: measured again every frame while it shows, reported only when the position
 * changed. The anchor can move without resizing (a Sidebar collapsed by Enter on its focused control moves that control
 * ~180px and renames it), the label can change, and Inter can finish loading after the first measure. One icon tooltip
 * shows at a time, so one loop runs; the layer's width is max-content, so it does not depend on where it sits. Each frame
 * only reads what can move it (the anchor's box, the layer's size, the viewport) and writes nothing; the full measure,
 * which walks the ancestors' styles, runs when one of those changed. Returns the stop function, which ends the loop.
 */
export function trackIconTooltip(anchor: HTMLElement, layer: HTMLElement, placement: "top" | "bottom", from: IconTooltipPosition | null, onMove: (position: IconTooltipPosition) => void) {
  const read = () => {
    const box = anchor.getBoundingClientRect();
    return `${box.left} ${box.top} ${box.width} ${box.height} ${layer.offsetWidth} ${layer.offsetHeight} ${window.innerWidth} ${window.innerHeight}`;
  };
  let last = from, seen = read(), frame = 0;
  const tick = () => {
    const now = anchor.isConnected && layer.isConnected ? read() : seen;
    if (now !== seen) {
      seen = now;
      const next = iconTooltipPosition(anchor, layer, placement);
      if (!last || next.top !== last.top || next.left !== last.left || next.side !== last.side) { last = next; onMove(next); }
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

/**
 * What the icon tooltip's fixed layer renders: hidden at the page's corner until it is measured, then at its position on
 * the side it fits; `data-state="closing"` while it fades out.
 */
export function iconTooltipLayerAttributes(position: IconTooltipPosition | null, closing: boolean) {
  return {
    "data-placement": position?.side,
    "data-state": closing ? "closing" : undefined,
    style: position ? { top: position.top, left: position.left } : { top: 0, left: 0, visibility: "hidden" as const },
  };
}
