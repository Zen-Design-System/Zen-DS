/*
 * Micro-interactions batch B (docs/context/micro-interactions-research-2026-12-08.md): a selection mark that slides from
 * the item it left to the item it lands on (Tabs' indicator bar, Segmented's thumb). FLIP on the new item's own
 * pseudo-element with the Web Animations API, so no element is added and React and Vue render the same markup. Timing
 * comes from the motion tokens (Motion/Duration/Base, Motion/Ease/Spring); distances are × --zen-motion-movement, and
 * at 0 (reduced motion) nothing slides: the mark jumps as before. Framework-free, DOM only when called (the web core).
 */

/** Motion/Duration/Base and a Motion/Ease curve (Spring by default) as the element sees them, and the movement factor. */
export function slideTiming(el: Element, ease: "spring" | "standard" = "spring"): { duration: number; easing: string; movement: number } {
  const style = getComputedStyle(el);
  const raw = style.getPropertyValue("--zen-motion-duration-base").trim();
  const value = parseFloat(raw);
  const duration = Number.isFinite(value) ? (/ms$/.test(raw) ? value : value * 1000) : 200;
  const easing = style.getPropertyValue(`--zen-motion-ease-${ease}`).trim() || (ease === "spring" ? "cubic-bezier(0.2, 0, 0, 1.24)" : "cubic-bezier(0.2, 0, 0, 1)");
  const movement = parseFloat(style.getPropertyValue("--zen-motion-movement"));
  return { duration, easing, movement: Number.isFinite(movement) ? movement : 1 };
}

/**
 * Where `from` sits relative to `to`, in `to`'s own CSS pixels (a scaled ancestor, such as a device preview, makes screen
 * pixels differ), measured from the edge an inline-start-anchored mark grows from (the right edge in RTL).
 */
export function slideOffset(from: Element, to: HTMLElement): { dx: number; fromWidth: number; toWidth: number } | undefined {
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  if (!a.width || !b.width) return undefined;
  const scale = b.width / (to.offsetWidth || b.width);
  const rtl = getComputedStyle(to).direction === "rtl";
  return { dx: ((rtl ? a.right - b.right : a.left - b.left) / scale), fromWidth: a.width / scale, toWidth: b.width / scale };
}

/** True when a slide can run: two different, connected items, Web Animations, and movement allowed. */
export function canSlide(from: Element | null | undefined, to: Element | null | undefined): to is HTMLElement {
  return Boolean(from && to && from !== to && from.isConnected && to.isConnected && typeof (to as HTMLElement).animate === "function");
}
